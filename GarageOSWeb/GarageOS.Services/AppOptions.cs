namespace GarageOS.Services;

/// <summary>
/// "App" section of a host's appsettings.json. Each process (API, bot) carries its own
/// version, because each ships on its own (ADR-0037, ADR-0039).
/// </summary>
public sealed class AppOptions
{
    public const string Section = "App";

    public string Version { get; init; } = "0.0.0";
}
