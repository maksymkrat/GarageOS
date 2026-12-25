using GarageOS.Services.Abstractions;
using GarageOS.Services.Photos;
using GarageOS.Services.Security;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace GarageOS.Services;

public static class DependencyInjection
{
    /// <summary>"App" section: the process's own version, shown by /app-version and the bot's /version.</summary>
    public static IServiceCollection AddAppInfo(this IServiceCollection services, IConfiguration configuration) =>
        services.Configure<AppOptions>(configuration.GetSection(AppOptions.Section));

    public static IServiceCollection AddBusinessServices(this IServiceCollection services)
    {
        services.AddSingleton(TimeProvider.System);

        services.AddSingleton<IPhotoStorage, FileSystemPhotoStorage>();

        services.AddScoped<IClientVehicleService, ClientVehicleService>();
        services.AddScoped<IOrderService, OrderService>();
        services.AddScoped<IFinanceService, FinanceService>();
        services.AddScoped<IMyVehicleService, MyVehicleService>();
        services.AddScoped<IAccountService, AccountService>();

        return services;
    }

    /// <summary>Everything the API needs for sign-in: codes, tokens and the bot side.</summary>
    public static IServiceCollection AddAuth(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddTelegramSignIn(configuration);

        services.Configure<JwtOptions>(configuration.GetSection(JwtOptions.Section));
        services.Configure<ReviewLoginOptions>(configuration.GetSection(ReviewLoginOptions.Section));

        services.AddSingleton<IAccessTokenFactory, AccessTokenFactory>();
        services.AddScoped<IAuthService, AuthService>();

        return services;
    }

    /// <summary>
    /// Only the bot side of sign-in (/start, shared contact). GarageOS.BotHost takes this alone:
    /// registering AuthService there would drag in token and clock services it never uses.
    /// </summary>
    public static IServiceCollection AddTelegramSignIn(this IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<TelegramOptions>(configuration.GetSection(TelegramOptions.Section));
        services.Configure<LoginCodeOptions>(configuration.GetSection(LoginCodeOptions.Section));

        services.AddScoped<ITelegramSignInService, TelegramSignInService>();

        return services;
    }
}
