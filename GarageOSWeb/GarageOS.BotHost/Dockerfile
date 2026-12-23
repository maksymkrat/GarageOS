# Build context: GarageOSWeb/. Image: garageos-bot (ADR-0037).
FROM mcr.microsoft.com/dotnet/runtime:10.0 AS base
WORKDIR /app
USER $APP_UID

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
ARG BUILD_CONFIGURATION=Release
WORKDIR /src
# Project files first: restore is cached until a reference changes.
COPY ["global.json", "./"]
COPY ["GarageOS.Domain/GarageOS.Domain.csproj", "GarageOS.Domain/"]
COPY ["GarageOS.DAL/GarageOS.DAL.csproj", "GarageOS.DAL/"]
COPY ["GarageOS.Services/GarageOS.Services.csproj", "GarageOS.Services/"]
COPY ["GarageOS.Telegram.Bot/GarageOS.Telegram.Bot.csproj", "GarageOS.Telegram.Bot/"]
COPY ["GarageOS.BotHost/GarageOS.BotHost.csproj", "GarageOS.BotHost/"]
RUN dotnet restore "GarageOS.BotHost/GarageOS.BotHost.csproj"
COPY . .
RUN dotnet publish "GarageOS.BotHost/GarageOS.BotHost.csproj" -c $BUILD_CONFIGURATION \
    -o /app/publish --no-restore /p:UseAppHost=false

FROM base AS final
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "GarageOS.BotHost.dll"]
