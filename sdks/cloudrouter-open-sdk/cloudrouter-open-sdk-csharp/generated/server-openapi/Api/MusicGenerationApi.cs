using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Sdkwork.CloudRouter.Open.Models;
using SdkHttpClient = Sdkwork.CloudRouter.Open.Http.HttpClient;

namespace Sdkwork.CloudRouter.Open.Api
{
    public class MusicGenerationApi
    {
        private readonly SdkHttpClient _client;

        public MusicGenerationApi(SdkHttpClient client)
        {
            _client = client;
        }

        /// <summary>
        /// Minimax create music generation
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Open.Models.MiniMaxMusicGenerationResponse?> CreateMusicGenerationAsync(Sdkwork.CloudRouter.Open.Models.MiniMaxMusicGenerationRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Open.Models.MiniMaxMusicGenerationResponse>(ApiPaths.AiPath("/music_generation"), body, null, null, "application/json");
        }



    }
}
