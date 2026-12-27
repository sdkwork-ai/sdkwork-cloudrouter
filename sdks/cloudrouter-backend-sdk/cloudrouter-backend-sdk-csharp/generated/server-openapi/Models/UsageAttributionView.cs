using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UsageAttributionView
    {
        public string? ApplicationId { get; set; }
        public string? AuthorizationOrganizationId { get; set; }
        public string? AuthorizationOrganizationNameSnapshot { get; set; }
        public string? BillingOrganizationId { get; set; }
        public string? BillingOrganizationNameSnapshot { get; set; }
        public string? BillingWalletId { get; set; }
        public string? CommerceOrderId { get; set; }
        public string? CommercePaymentId { get; set; }
        public string? CommerceSubscriptionId { get; set; }
        public string? EnterpriseOrderId { get; set; }
        public string? EnterpriseOrderNo { get; set; }
        public string? MembershipSeatAssignmentId { get; set; }
        public string? MembershipSeatNo { get; set; }
        public string? MembershipSubscriptionId { get; set; }
        public string? MembershipSubscriptionStatus { get; set; }
        public string? ReasonCode { get; set; }
        public string? ResolvedAtEpochMillis { get; set; }
        public string? SeatAllocationMethod { get; set; }
        public string? SeatAssignedAtEpochMillis { get; set; }
        public string? SeatId { get; set; }
        public string? SeatNameSnapshot { get; set; }
        public string? SeatPolicyId { get; set; }
        public string SeatStatus { get; set; }
        public Dictionary<string, string>? Snapshot { get; set; }
        public string Status { get; set; }
        public string? TenantId { get; set; }
        public string? UserId { get; set; }
        public string? UserNameSnapshot { get; set; }
    }
}
