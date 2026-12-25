using GarageOS.Api.Infrastructure;
using GarageOS.Services.Abstractions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GarageOS.Api.Controllers;

[ApiController]
[Route("account")]
[Authorize]
public class AccountController(IAccountService account) : ControllerBase
{
    [HttpDelete]
    public async Task<IActionResult> Delete(CancellationToken ct)
    {
        await account.DeleteAsync(User.UserId(), ct);

        return NoContent();
    }
}
