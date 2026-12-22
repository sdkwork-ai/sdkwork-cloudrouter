using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Sdkwork.CloudRouter.Open.Models;
using SdkHttpClient = Sdkwork.CloudRouter.Open.Http.HttpClient;

namespace Sdkwork.CloudRouter.Open.Api
{
    public class VideoGenerationApi
    {
        private readonly SdkHttpClient _client;

        public VideoGenerationApi(SdkHttpClient client)
        {
            _client = client;
        }

        /// <summary>
        /// MiniMax video generation
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Open.Models.MinimaxVideoGenerationTask?> CreateVideoGenerationAsync(Sdkwork.CloudRouter.Open.Models.MinimaxVideoGenerationRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Open.Models.MinimaxVideoGenerationTask>(ApiPaths.AiPath("/video_generation"), body, null, null, "application/json");
        }



    }
}
