using GarageOS.DAL;
using GarageOS.Services;
using GarageOS.Services.Security;
using GarageOS.Telegram.Bot;

// The bot's own process: long polling for /start and shared contacts, nothing over HTTP.
// Login codes are sent by GarageOS.Api, which only talks to Telegram outbound (ADR-0037).
var builder = Host.CreateApplicationBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("Garage")
    ?? throw new InvalidOperationException(
        "Не задано ConnectionStrings:Garage. Задай через user secrets — див. README.");

_ = builder.Configuration[$"{TelegramOptions.Section}:BotToken"]
    ?? throw new InvalidOperationException(
        "Не задано Telegram:BotToken. Задай через user secrets — див. README.");

builder.Services.AddAppInfo(builder.Configuration);
builder.Services.AddDataAccess(connectionString);
builder.Services.AddTelegramSignIn(builder.Configuration);
builder.Services.AddTelegramPolling();

builder.Build().Run();
