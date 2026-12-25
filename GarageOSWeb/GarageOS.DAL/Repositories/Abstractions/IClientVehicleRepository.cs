using GarageOS.DAL.Entities;

namespace GarageOS.DAL.Repositories.Abstractions;

public sealed record ClientVehicleDebt(ClientVehicleEntity Vehicle, decimal Debt);

public interface IClientVehicleRepository
{
    Task<IReadOnlyList<ClientVehicleEntity>> GetAllAsync(int userId, CancellationToken ct = default);

    Task<ClientVehicleEntity?> GetByIdAsync(int userId, int id, CancellationToken ct = default);

    Task<IReadOnlyList<ClientVehicleDebt>> GetDebtorsAsync(int userId, CancellationToken ct = default);

    Task<IReadOnlyDictionary<int, decimal>> GetDebtsAsync(int userId, CancellationToken ct = default);

    Task<decimal> GetDebtAsync(int vehicleId, CancellationToken ct = default);

    Task<int> CountSiblingsAsync(int clientId, int exceptVehicleId, CancellationToken ct = default);

    Task<ClientVehicleEntity?> GetForUpdateAsync(int userId, int id, CancellationToken ct = default);

    void Add(ClientVehicleEntity vehicle);
}
