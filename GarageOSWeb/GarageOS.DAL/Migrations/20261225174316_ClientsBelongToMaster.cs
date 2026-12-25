using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GarageOS.DAL.Migrations
{
    /// <inheritdoc />
    public partial class ClientsBelongToMaster : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_client_vehicles_clients_client_id",
                table: "client_vehicles");

            migrationBuilder.DropForeignKey(
                name: "fk_clients_users_user_id",
                table: "clients");

            migrationBuilder.DropIndex(
                name: "ix_clients_phone",
                table: "clients");

            migrationBuilder.DropIndex(
                name: "ix_clients_user_id",
                table: "clients");

            // user_id used to mean the client's own account; now it is the master who keeps
            // the client. Until now there was a single master, so every client is theirs.
            // Without that account the NOT NULL below fails, instead of guessing an owner.
            migrationBuilder.Sql(
                "UPDATE clients SET user_id = (SELECT id FROM users WHERE telegram_id = 465452861);");

            migrationBuilder.AlterColumn<int>(
                name: "user_id",
                table: "clients",
                type: "integer",
                nullable: false,
                oldClrType: typeof(int),
                oldType: "integer",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_clients_user_id_phone",
                table: "clients",
                columns: new[] { "user_id", "phone" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "fk_client_vehicles_clients_client_id",
                table: "client_vehicles",
                column: "client_id",
                principalTable: "clients",
                principalColumn: "id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "fk_clients_users_user_id",
                table: "clients",
                column: "user_id",
                principalTable: "users",
                principalColumn: "id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_client_vehicles_clients_client_id",
                table: "client_vehicles");

            migrationBuilder.DropForeignKey(
                name: "fk_clients_users_user_id",
                table: "clients");

            migrationBuilder.DropIndex(
                name: "ix_clients_user_id_phone",
                table: "clients");

            migrationBuilder.AlterColumn<int>(
                name: "user_id",
                table: "clients",
                type: "integer",
                nullable: true,
                oldClrType: typeof(int),
                oldType: "integer");

            migrationBuilder.CreateIndex(
                name: "ix_clients_phone",
                table: "clients",
                column: "phone",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_clients_user_id",
                table: "clients",
                column: "user_id");

            migrationBuilder.AddForeignKey(
                name: "fk_client_vehicles_clients_client_id",
                table: "client_vehicles",
                column: "client_id",
                principalTable: "clients",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "fk_clients_users_user_id",
                table: "clients",
                column: "user_id",
                principalTable: "users",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);
        }
    }
}
