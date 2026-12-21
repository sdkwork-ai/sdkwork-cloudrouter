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
        /// Kling create avatar video
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Open.Models.KlingVideoGenerationTask?> CreateV1VideosAvatarAsync(Sdkwork.CloudRouter.Open.Models.KlingAvatarCreateRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Open.Models.KlingVideoGenerationTask>("/kling/v1/videos/avatar", body, null, null, "application/json");
        }

        /// <summary>
        /// Kling video generation
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Open.Models.KlingVideoGenerationTask?> CreateV1VideosGenerationAsync(Sdkwork.CloudRouter.Open.Models.KlingVideoGenerationRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Open.Models.KlingVideoGenerationTask>("/kling/v1/videos/generations", body, null, null, "application/json");
        }

        /// <summary>
        /// Kling retrieve video generation
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Open.Models.KlingVideoGenerationTask?> ListV1VideosGenerationsAsync(string taskId)
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Open.Models.KlingVideoGenerationTask>($"/kling/v1/videos/generations/{SerializePathParameter(taskId, new PathParameterSpec("task_id", "simple", false))}");
        }

        /// <summary>
        /// Kling image to video
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Open.Models.KlingVideoGenerationTask?> CreateV1VideosImage2videoAsync(Sdkwork.CloudRouter.Open.Models.KlingImageToVideoRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Open.Models.KlingVideoGenerationTask>("/kling/v1/videos/image2video", body, null, null, "application/json");
        }

        /// <summary>
        /// Kling retrieve image-to-video generation
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Open.Models.KlingVideoGenerationTask?> ListV1VideosImage2videoAsync(string taskId)
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Open.Models.KlingVideoGenerationTask>($"/kling/v1/videos/image2video/{SerializePathParameter(taskId, new PathParameterSpec("task_id", "simple", false))}");
        }

        /// <summary>
        /// Kling create motion control video
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Open.Models.KlingVideoGenerationTask?> CreateV1VideosMotionControlAsync(Sdkwork.CloudRouter.Open.Models.KlingMotionControlRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Open.Models.KlingVideoGenerationTask>("/kling/v1/videos/motion-control", body, null, null, "application/json");
        }

        private sealed record PathParameterSpec(string Name, string Style, bool Explode);

        private static string SerializePathParameter(object? value, PathParameterSpec spec)
        {
            if (value is null)
            {
                return string.Empty;
            }
            var style = string.IsNullOrWhiteSpace(spec.Style) ? "simple" : spec.Style;
            if (value is System.Collections.IDictionary dictionary)
            {
                return SerializePathObject(spec.Name, dictionary, style, spec.Explode);
            }
            if (value is System.Collections.IEnumerable enumerable && value is not string)
            {
                return SerializePathArray(spec.Name, enumerable, style, spec.Explode);
            }
            return PathPrimitivePrefix(spec.Name, style) + Uri.EscapeDataString(value.ToString() ?? string.Empty);
        }

        private static string SerializePathArray(string name, System.Collections.IEnumerable values, string style, bool explode)
        {
            var serialized = new List<string>();
            foreach (var item in values)
            {
                if (item is not null)
                {
                    serialized.Add(Uri.EscapeDataString(item.ToString() ?? string.Empty));
                }
            }
            if (serialized.Count == 0)
            {
                return PathPrefix(name, style);
            }
            if (style == "matrix")
            {
                if (explode)
                {
                    var parts = new List<string>();
                    foreach (var item in serialized)
                    {
                        parts.Add(";" + name + "=" + item);
                    }
                    return string.Join(string.Empty, parts);
                }
                return ";" + name + "=" + string.Join(",", serialized);
            }
            var separator = explode ? "." : ",";
            return PathPrefix(name, style) + string.Join(separator, serialized);
        }

        private static string SerializePathObject(string name, System.Collections.IDictionary values, string style, bool explode)
        {
            var entries = new List<string>();
            var exploded = new List<string>();
            foreach (System.Collections.DictionaryEntry item in values)
            {
                if (item.Value is null)
                {
                    continue;
                }
                var escapedKey = Uri.EscapeDataString(item.Key.ToString() ?? string.Empty);
                var escapedValue = Uri.EscapeDataString(item.Value.ToString() ?? string.Empty);
                if (explode)
                {
                    exploded.Add(style == "matrix" ? ";" + escapedKey + "=" + escapedValue : escapedKey + "=" + escapedValue);
                }
                else
                {
                    entries.Add(escapedKey);
                    entries.Add(escapedValue);
                }
            }
            if (style == "matrix")
            {
                return explode ? string.Join(string.Empty, exploded) : ";" + name + "=" + string.Join(",", entries);
            }
            if (explode)
            {
                var separator = style == "label" ? "." : ",";
                return PathPrefix(name, style) + string.Join(separator, exploded);
            }
            return PathPrefix(name, style) + string.Join(",", entries);
        }

        private static string PathPrefix(string name, string style)
        {
            return style switch
            {
                "label" => ".",
                "matrix" => ";" + name,
                _ => string.Empty,
            };
        }

        private static string PathPrimitivePrefix(string name, string style)
        {
            return style == "matrix" ? ";" + name + "=" : PathPrefix(name, style);
        }


    }
}
