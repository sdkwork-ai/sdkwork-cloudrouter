using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminAuthInviteCodePolicy
    {
        public bool LoginRequired { get; set; }
        public bool RegisterRequired { get; set; }
    }
}
