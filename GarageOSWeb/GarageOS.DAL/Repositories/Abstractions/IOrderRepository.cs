using GarageOS.DAL.Entities;

namespace GarageOS.DAL.Repositories.Abstractions;

public interface IOrderRepository
{
    Task<IReadOnlyList<OrderEntity>> GetAllAsync(int userId, bool includeLines, CancellationToken ct = default);

    Task<OrderEntity?> GetByIdAsync(int userId, int id, CancellationToken ct = default);

    Task<IReadOnlyList<OrderEntity>> GetByClientVehicleIdAsync(int vehicleId, CancellationToken ct = default);

    Task<OrderEntity?> GetForUpdateAsync(int userId, int id, CancellationToken ct = default);

    Task<IReadOnlyList<OrderEntity>> GetByClientVehicleIdForUpdateAsync(int vehicleId, CancellationToken ct = default);

    void Add(OrderEntity order);

    Task<bool> ExistsAsync(int userId, int id, CancellationToken ct = default);

    Task<OrderWorkEntity?> GetWorkForUpdateAsync(int userId, int orderId, int workId, CancellationToken ct = default);

    Task<OrderPartEntity?> GetPartForUpdateAsync(int userId, int orderId, int partId, CancellationToken ct = default);

    void Remove(OrderEntity order);

    void AddPhoto(OrderPhotoEntity photo);

    Task<OrderPhotoEntity?> GetPhotoForUpdateAsync(int userId, int orderId, int photoId, CancellationToken ct = default);

    void RemovePhoto(OrderPhotoEntity photo);

    void AddWork(OrderWorkEntity work);

    void AddPart(OrderPartEntity part);

    void RemoveWork(OrderWorkEntity work);

    void RemovePart(OrderPartEntity part);
}
