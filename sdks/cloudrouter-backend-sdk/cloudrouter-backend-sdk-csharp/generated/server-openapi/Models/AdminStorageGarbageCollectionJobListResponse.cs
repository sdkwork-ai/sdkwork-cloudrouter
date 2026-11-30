using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminStorageGarbageCollectionJobListResponse
    {
        public List<AdminStorageGarbageCollectionJob> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
