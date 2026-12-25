using GarageOS.DAL.Repositories.Abstractions;
using GarageOS.Services.Abstractions;
using GarageOS.Services.Exceptions;

namespace GarageOS.Services;

public class AccountService(
    IUserRepository users,
    IMyVehicleRepository vehicles,
    IPhotoStorage photos,
    IUnitOfWork uow) : IAccountService
{
    public async Task DeleteAsync(int userId, CancellationToken ct = default)
    {
        var user = await users.GetByIdAsync(userId, ct)
                   ?? throw new NotFoundException("Акаунт не знайдено");

        var owned = await vehicles.GetAllAsync(userId, includeLog: false, ct);

        // The database cascades to vehicles, their log and login codes. The workshop's
        // client card is not the account's data: it only loses its link (ADR-0043).
        users.Remove(user);

        await uow.SaveChangesAsync(ct);

        foreach (var vehicle in owned)
        {
            photos.DeleteAll(PhotoOwner.MyVehicle, vehicle.Id);
        }
    }
}
