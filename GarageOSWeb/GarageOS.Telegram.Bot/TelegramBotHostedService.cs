using Microsoft.Extensions.Hosting;
using GarageOS.Services;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Telegram.Bot;
using Telegram.Bot.Polling;
using Telegram.Bot.Types.Enums;

namespace GarageOS.Telegram.Bot;

public sealed class TelegramBotHostedService(
    ITelegramBotClient bot,
    BotUpdateHandler handler,
    IOptions<AppOptions> app,
    ILogger<TelegramBotHostedService> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var me = await bot.GetMe(stoppingToken);

        // "слухає апдейти" is what the Deploy workflow waits for in the log: keep the words.
        log.LogInformation(
            "Бот @{Username} {Version} слухає апдейти через long polling", me.Username, app.Value.Version);

        var options = new ReceiverOptions
        {
            AllowedUpdates = [UpdateType.Message],

            DropPendingUpdates = true
        };

        await bot.ReceiveAsync(handler, options, stoppingToken);
    }
}
