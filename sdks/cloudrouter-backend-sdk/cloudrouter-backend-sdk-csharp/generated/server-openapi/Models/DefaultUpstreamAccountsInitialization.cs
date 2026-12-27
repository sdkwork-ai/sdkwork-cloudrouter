using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class DefaultUpstreamAccountsInitialization
    {
        public int AccountsCreated { get; set; }
        public int AccountsSkipped { get; set; }
        public int GroupsCreated { get; set; }
        public int GroupsSkipped { get; set; }
        public List<DefaultUpstreamAccountInitializationItem> Items { get; set; }
        public string Locale { get; set; }
        public int SuppliersCreated { get; set; }
        public int SuppliersSkipped { get; set; }
        public int SuppliersTotal { get; set; }
        public int SuppliersUpdated { get; set; }
    }
}
