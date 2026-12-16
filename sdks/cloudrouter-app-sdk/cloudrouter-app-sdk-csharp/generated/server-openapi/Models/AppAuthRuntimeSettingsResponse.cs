using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class AppAuthRuntimeSettingsResponse
    {
        public Dictionary<string, object>? AccountScopePolicy { get; set; }
        public Dictionary<string, object> InviteCodePolicy { get; set; }
        public string LeftRailMode { get; set; }
        public List<string> LoginMethods { get; set; }
        public bool OauthLoginEnabled { get; set; }
        public List<string> OauthProviders { get; set; }
        public string OauthRegion { get; set; }
        public bool QrLoginEnabled { get; set; }
        public string QrLoginType { get; set; }
        public List<string> RecoveryMethods { get; set; }
        public List<string> RegisterMethods { get; set; }
        public Dictionary<string, object> VerificationPolicy { get; set; }
    }
}
