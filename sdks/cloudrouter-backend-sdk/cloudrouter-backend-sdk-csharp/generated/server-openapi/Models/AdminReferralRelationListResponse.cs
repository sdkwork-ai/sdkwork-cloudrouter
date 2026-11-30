using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminReferralRelationListResponse
    {
        public List<AdminReferralRelation> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
