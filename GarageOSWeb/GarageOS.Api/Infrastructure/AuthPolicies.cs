using System.Security.Claims;

namespace GarageOS.Api.Infrastructure;

public static class RateLimitPolicies
{
    public const string Auth = "auth";
}

public static class ClaimsPrincipalExtensions
{
    public static int UserId(this ClaimsPrincipal principal)
    {
        var sub = principal.FindFirstValue("sub")
                  ?? throw new InvalidOperationException("У токені немає claim sub");

        return int.Parse(sub);
    }
}
