namespace GarageOS.DAL.Entities;

public class ClientEntity : BaseEntity
{
    public required string Name { get; set; }

    public required string Phone { get; set; }

    // The master who keeps this client, never the client's own account (ADR-0044).
    public int UserId { get; set; }
    public UserEntity User { get; set; } = null!;

    public ICollection<ClientVehicleEntity> Vehicles { get; set; } = [];
}
