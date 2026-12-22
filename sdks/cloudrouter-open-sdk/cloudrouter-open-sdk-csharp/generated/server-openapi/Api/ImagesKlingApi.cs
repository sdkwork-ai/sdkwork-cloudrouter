using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Sdkwork.CloudRouter.Open.Models;
using SdkHttpClient = Sdkwork.CloudRouter.Open.Http.HttpClient;

namespace Sdkwork.CloudRouter.Open.Api
{
    public class ImagesKlingApi
    {
        private readonly SdkHttpClient _client;

        public ImagesKlingApi(SdkHttpClient client)
        {
            _client = client;
        }

        /// <summary>
        /// Kling image generation
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Open.Models.KlingImageGenerationTask?> CreateV1ImagesGenerationAsync(Sdkwork.CloudRouter.Open.Models.KlingImageGenerationRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Open.Models.KlingImageGenerationTask>("/kling/v1/images/generations", body, null, null, "application/json");
        }



    }
}
