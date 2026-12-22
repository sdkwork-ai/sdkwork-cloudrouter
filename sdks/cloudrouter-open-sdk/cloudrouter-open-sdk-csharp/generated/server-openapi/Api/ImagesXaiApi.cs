using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Sdkwork.CloudRouter.Open.Models;
using SdkHttpClient = Sdkwork.CloudRouter.Open.Http.HttpClient;

namespace Sdkwork.CloudRouter.Open.Api
{
    public class ImagesXaiApi
    {
        private readonly SdkHttpClient _client;

        public ImagesXaiApi(SdkHttpClient client)
        {
            _client = client;
        }

        /// <summary>
        /// xAI Grok Imagine image edit
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Open.Models.XaiImageGenerationResponse?> CreateV1ImagesEditAsync(Sdkwork.CloudRouter.Open.Models.XaiImageEditRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Open.Models.XaiImageGenerationResponse>("/xai/v1/images/edits", body, null, null, "application/json");
        }

        /// <summary>
        /// xAI Grok Imagine image generation
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Open.Models.XaiImageGenerationResponse?> CreateV1ImagesGenerationAsync(Sdkwork.CloudRouter.Open.Models.XaiImageGenerationRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Open.Models.XaiImageGenerationResponse>("/xai/v1/images/generations", body, null, null, "application/json");
        }



    }
}
