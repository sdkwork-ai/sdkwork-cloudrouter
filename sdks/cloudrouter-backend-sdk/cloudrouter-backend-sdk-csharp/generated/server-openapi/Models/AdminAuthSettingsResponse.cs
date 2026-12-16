using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminAuthSettingsResponse
    {
        public Dictionary<string, object> AccountScopePolicy { get; set; }
        public AdminAuthInviteCodePolicy InviteCodePolicy { get; set; }
        public string LeftRailMode { get; set; }
        public List<string> LoginMethods { get; set; }
        public bool OauthLoginEnabled { get; set; }
        public List<string> OauthProviders { get; set; }
        public string OauthRegion { get; set; }
        public bool QrLoginEnabled { get; set; }
        public string QrLoginType { get; set; }
        public List<string> RecoveryMethods { get; set; }
        public List<string> RegisterMethods { get; set; }
        public int SessionTtlDays { get; set; }
        public int SessionTtlDaysMax { get; set; }
        public Dictionary<string, string> VerificationPolicy { get; set; }
        public Dictionary<string, string> Wechat { get; set; }
    }
}
