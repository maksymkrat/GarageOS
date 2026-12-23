FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS base
WORKDIR /app
# Mount point for the photos volume (Storage__PhotosRoot). Created here and owned
# by the app user, so an empty named volume inherits that ownership on first mount.
RUN mkdir -p /data/photos && chown "$APP_UID" /data/photos
USER $APP_UID
EXPOSE 8080

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
ARG BUILD_CONFIGURATION=Release
WORKDIR /src
# Project files first: restore is cached until a reference changes.
COPY ["global.json", "./"]
COPY ["GarageOS.Domain/GarageOS.Domain.csproj", "GarageOS.Domain/"]
COPY ["GarageOS.DAL/GarageOS.DAL.csproj", "GarageOS.DAL/"]
COPY ["GarageOS.Services/GarageOS.Services.csproj", "GarageOS.Services/"]
COPY ["GarageOS.Telegram.Bot/GarageOS.Telegram.Bot.csproj", "GarageOS.Telegram.Bot/"]
COPY ["GarageOS.Api/GarageOS.Api.csproj", "GarageOS.Api/"]
RUN dotnet restore "GarageOS.Api/GarageOS.Api.csproj"
COPY . .
RUN dotnet publish "GarageOS.Api/GarageOS.Api.csproj" -c $BUILD_CONFIGURATION \
    -o /app/publish --no-restore /p:UseAppHost=false

FROM base AS final
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "GarageOS.Api.dll"]
