using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class NotificationListResponse
    {
        public List<NotificationItem> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
