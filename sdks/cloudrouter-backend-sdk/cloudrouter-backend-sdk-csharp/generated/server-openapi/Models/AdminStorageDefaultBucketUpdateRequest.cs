using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminStorageDefaultBucketUpdateRequest
    {
        public string BucketId { get; set; }
        public string Reason { get; set; }
    }
}
