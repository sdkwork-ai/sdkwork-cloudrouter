using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class RechargePackagePage
    {
        public List<AdminRechargePackage> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
