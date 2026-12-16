using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class UpdateSettingsRequest
    {
        public string Language { get; set; }
        public UpdateSettingsNotificationsRequest Notifications { get; set; }
        public string Timezone { get; set; }
        public string WebhookUrl { get; set; }
    }
}
