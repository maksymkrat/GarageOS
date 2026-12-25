using System.Text;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using GarageOS.Api.Infrastructure;
using GarageOS.DAL;
using GarageOS.Services;
using GarageOS.Services.Photos;
using GarageOS.Services.Security;
using GarageOS.Telegram.Bot;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("Garage")
    ?? throw new InvalidOperationException(
        "Не задано ConnectionStrings:Garage. Задай через user secrets — див. README.");

var jwtKey = builder.Configuration[$"{JwtOptions.Section}:Key"]
    ?? throw new InvalidOperationException(
        "Не задано Jwt:Key. Задай через user secrets — див. README.");

_ = builder.Configuration[$"{TelegramOptions.Section}:BotToken"]
    ?? throw new InvalidOperationException(
        "Не задано Telegram:BotToken. Задай через user secrets — див. README.");

if (string.IsNullOrWhiteSpace(builder.Configuration[$"{TelegramOptions.Section}:BotUsername"]))
{
    throw new InvalidOperationException(
        "Не задано Telegram:BotUsername. Це нік бота, якому належить Telegram:BotToken.");
}

var photosRoot = builder.Configuration[$"{StorageOptions.Section}:PhotosRoot"];

if (string.IsNullOrWhiteSpace(photosRoot))
{
    if (!builder.Environment.IsDevelopment())
    {
        throw new InvalidOperationException(
            "Не задано Storage:PhotosRoot. На сервері він приходить як " +
            "Storage__PhotosRoot і мусить вказувати на змонтований том поза " +
            "теками публікації — інакше фото зникнуть із наступним деплоєм.");
    }

    photosRoot = Path.Combine(builder.Environment.ContentRootPath, "..", "_data", "photos");
}

builder.Services.Configure<StorageOptions>(
    options => options.PhotosRoot = Path.GetFullPath(photosRoot));

builder.Services.AddAppInfo(builder.Configuration);
builder.Services.AddDataAccess(connectionString);
builder.Services.AddBusinessServices();

builder.Services.AddAuth(builder.Configuration);
// Outbound only: login codes. Polling for /start lives in GarageOS.BotHost (ADR-0037).
builder.Services.AddTelegramClient();

var jwtOptions = builder.Configuration.GetSection(JwtOptions.Section).Get<JwtOptions>() ?? new JwtOptions();

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false;

        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidIssuer = jwtOptions.Issuer,
            ValidAudience = jwtOptions.Audience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateIssuerSigningKey = true,
            ValidateLifetime = true,

            ClockSkew = TimeSpan.FromSeconds(30)
        };
    });

builder.Services.AddAuthorization(options => options.AddPolicy(
    AuthPolicies.Master,
    policy => policy.RequireClaim(AccessTokenFactory.MasterClaim, "true")));

// On the server the API sits behind the host's nginx and publishes its port on
// 127.0.0.1 only, so whoever sets X-Forwarded-For is already on the machine.
// Without this every request would look like it came from the proxy, and the auth
// rate limit below would become one shared bucket for all users.
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});

builder.Services.AddRateLimiter(limiter =>
{
    limiter.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    limiter.AddPolicy(RateLimitPolicies.Auth, context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 10,
            Window = TimeSpan.FromMinutes(1)
        }));
});

builder.Services.AddControllers().AddJsonOptions(options =>
{
    options.JsonSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
});

builder.Services.AddExceptionHandler<BadRequestExceptionHandler>();
builder.Services.AddExceptionHandler<NotFoundExceptionHandler>();
builder.Services.AddExceptionHandler<AuthExceptionHandler>();
builder.Services.AddProblemDetails();
builder.Services.AddOpenApi(options => options.AddDocumentTransformer<BearerSecuritySchemeTransformer>());

var app = builder.Build();

app.UseForwardedHeaders();
app.UseExceptionHandler();

// Always on locally; on the server only when Swagger__Enabled=true. The document lists every
// route, but each one still demands its token: Swagger is a view, not a way in.
if (app.Environment.IsDevelopment() || app.Configuration.GetValue<bool>("Swagger:Enabled"))
{
    app.MapOpenApi();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/openapi/v1.json", "GarageOS API");
        options.RoutePrefix = "swagger";
    });
}

app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

// Which build is running: plain text, no token, outside the client contract (ADR-0039).
app.MapGet("/app-version", (IOptions<AppOptions> options) => Results.Text(options.Value.Version))
    .AllowAnonymous()
    .WithTags("Service");

// Google Play needs a public privacy policy; keep its text in step with the data we store (ADR-0042).
app.MapMethods("/privacy", [HttpMethods.Get, HttpMethods.Head], () => Results.Stream(
        typeof(Program).Assembly.GetManifestResourceStream("privacy.html")!,
        "text/html; charset=utf-8"))
    .AllowAnonymous()
    .WithTags("Service");

app.Run();
