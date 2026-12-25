using GarageOS.DAL.Repositories.Abstractions;
using GarageOS.Services.Abstractions;
using GarageOS.Services.Exceptions;

namespace GarageOS.Services;

public class AccountService(
    IUserRepository users,
    IMyVehicleRepository vehicles,
    IClientVehicleRepository clientVehicles,
    IOrderRepository orders,
    IPhotoStorage photos,
    IUnitOfWork uow) : IAccountService
{
    public async Task DeleteAsync(int userId, CancellationToken ct = default)
    {
        var user = await users.GetByIdAsync(userId, ct)
                   ?? throw new NotFoundException("Акаунт не знайдено");

        var owned = await vehicles.GetAllAsync(userId, includeLog: false, ct);
        var serviced = await clientVehicles.GetAllAsync(userId, ct);
        var workOrders = await orders.GetAllAsync(userId, includeLines: false, ct);

        // The database cascades to everything the account owns: vehicles with their log,
        // login codes, and the workshop's clients with their orders (ADR-0044).
        users.Remove(user);

        await uow.SaveChangesAsync(ct);

        foreach (var vehicle in owned)
        {
            photos.DeleteAll(PhotoOwner.MyVehicle, vehicle.Id);
        }

        foreach (var vehicle in serviced)
        {
            photos.DeleteAll(PhotoOwner.ClientVehicle, vehicle.Id);
        }

        foreach (var order in workOrders)
        {
            photos.DeleteAll(PhotoOwner.Order, order.Id);
        }
    }
}
