using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Sdkwork.CloudRouter.Open.Models;
using SdkHttpClient = Sdkwork.CloudRouter.Open.Http.HttpClient;

namespace Sdkwork.CloudRouter.Open.Api
{
    public class VideosKlingApi
    {
        private readonly SdkHttpClient _client;

        public VideosKlingApi(SdkHttpClient client)
        {
            _client = client;
        }

        /// <summary>
        /// Kling create motion control video
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Open.Models.KlingVideoGenerationTask?> CreateKlingAsync(Sdkwork.CloudRouter.Open.Models.KlingMotionControlRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Open.Models.KlingVideoGenerationTask>("/motion-control/kling-2.6", body, null, null, "application/json");
        }



    }
}
