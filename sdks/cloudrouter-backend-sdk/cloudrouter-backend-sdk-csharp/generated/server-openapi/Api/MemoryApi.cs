using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Sdkwork.CloudRouter.Backend.Models;
using SdkHttpClient = Sdkwork.CloudRouter.Backend.Http.HttpClient;

namespace Sdkwork.CloudRouter.Backend.Api
{
    public class MemoryApi
    {
        private readonly SdkHttpClient _client;

        public MemoryApi(SdkHttpClient client)
        {
            _client = client;
        }

        /// <summary>
        /// List memory records
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.MemoriesListResult?> MemoriesListAsync()
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.MemoriesListResult>(ApiPaths.BackendPath("/memory/memories"));
        }

        /// <summary>
        /// List memory categories
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.SpacesListResult?> SpacesListAsync()
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.SpacesListResult>(ApiPaths.BackendPath("/memory/spaces"));
        }



    }
}
