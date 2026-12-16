using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class UpdateSettingsNotificationsRequest
    {
        public bool ApiMonitor { get; set; }
        public bool BillReminder { get; set; }
        public bool QuotaWarning { get; set; }
    }
}
