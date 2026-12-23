using GarageOS.Services.Abstractions;
using GarageOS.Services.Security;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Telegram.Bot;

namespace GarageOS.Telegram.Bot;

public static class DependencyInjection
{
    /// <summary>
    /// Bot client and outgoing messages (login codes). Safe in any number of processes:
    /// sending does not compete for updates.
    /// </summary>
    public static IServiceCollection AddTelegramClient(this IServiceCollection services)
    {
        services.AddSingleton<ITelegramBotClient>(sp =>
        {
            var options = sp.GetRequiredService<IOptions<TelegramOptions>>().Value;

            return new TelegramBotClient(options.BotToken);
        });

        services.AddSingleton<ITelegramNotifier, TelegramNotifier>();

        return services;
    }

    /// <summary>
    /// Long polling for incoming updates (/start, shared contact). Exactly one process per
    /// bot token may run this: Telegram hands updates to a single getUpdates caller.
    /// </summary>
    public static IServiceCollection AddTelegramPolling(this IServiceCollection services)
    {
        services.AddTelegramClient();

        services.AddSingleton<BotUpdateHandler>();
        services.AddHostedService<TelegramBotHostedService>();

        return services;
    }
}
