using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class AcknowledgeNotificationResponse
    {
        public string State { get; set; }
        public bool Updated { get; set; }
    }
}
