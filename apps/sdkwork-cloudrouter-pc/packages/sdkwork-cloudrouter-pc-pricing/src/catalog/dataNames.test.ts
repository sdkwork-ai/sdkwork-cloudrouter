import { describe, expect, it } from 'vitest';
import {
  dataNameLocale,
  humanizeCode,
  pricingMeterDisplayName,
  pricingOperationDisplayName,
  regionDisplayName,
  vendorDisplayName,
} from './dataNames';
import { pricingMessages } from '../i18n';

describe('pricing data name localization', () => {
  it('resolves known vendors to localized display names', () => {
    expect(vendorDisplayName('openai', 'en-US')).toBe('OpenAI');
    expect(vendorDisplayName('openai', 'zh-CN')).toBe('OpenAI');
    expect(vendorDisplayName('google', 'zh-CN')).toBe('谷歌');
    expect(vendorDisplayName('alibaba', 'zh-CN')).toBe('阿里云');
    expect(vendorDisplayName('volcengine', 'zh-CN')).toBe('火山引擎');
    expect(vendorDisplayName('deepseek', 'ja-JP')).toBe('DeepSeek');
  });

  it('resolves known regions to localized display names', () => {
    expect(regionDisplayName('global', 'en-US')).toBe('Global');
    expect(regionDisplayName('cn', 'zh-CN')).toBe('中国大陆');
    expect(regionDisplayName('us', 'en-US')).toBe('United States');
    expect(regionDisplayName('us_east_1', 'zh-CN')).toBe('美国东部（弗吉尼亚北部）');
  });

  it('falls back to humanized codes for unknown catalog codes', () => {
    expect(vendorDisplayName('unknown_vendor', 'zh-CN')).toBe('Unknown Vendor');
    expect(regionDisplayName('eu_west_9', 'en-US')).toBe('Eu West 9');
  });

  it('humanizes stable pricing codes without changing source identity', () => {
    expect(humanizeCode('video_output_second')).toBe('Video Output Second');
    expect(humanizeCode('llm_input_token')).toBe('Llm Input Token');
  });

  it('maps language tags to the dictionary locale', () => {
    expect(dataNameLocale('en-US')).toBe('en');
    expect(dataNameLocale('zh-CN')).toBe('zh');
    expect(dataNameLocale('zh')).toBe('zh');
    expect(dataNameLocale('ja-JP')).toBe('en');
  });
});

function translatorFor(locale: 'en' | 'zh') {
  const messages: Record<string, string> = pricingMessages[locale];
  return (key: string) => messages[key] ?? key;
}

describe('pricing meter display names', () => {
  it('localizes every catalog meter code instead of the English catalog display name', () => {
    const zh = translatorFor('zh');
    const en = translatorFor('en');
    expect(pricingMeterDisplayName({ meterCode: 'llm_input_token', meterDisplayName: 'LLM input tokens' }, zh))
      .toBe('输入 Token');
    expect(pricingMeterDisplayName({ meterCode: 'llm_output_token', meterDisplayName: 'LLM output tokens' }, zh))
      .toBe('输出 Token');
    expect(pricingMeterDisplayName({ meterCode: 'document_page', meterDisplayName: 'Document pages' }, zh))
      .toBe('文档页面');
    expect(pricingMeterDisplayName({ meterCode: 'llm_input_token', meterDisplayName: 'LLM input tokens' }, en))
      .toBe('Input tokens');
  });

  it('keeps every billing meter code from the shared domain vocabulary translatable', () => {
    const codes = [
      'llm_input_token', 'llm_output_token', 'llm_reasoning_token', 'llm_cache_write_token',
      'llm_cache_read_token', 'llm_cache_storage_token_hour', 'embedding_input_token',
      'embedding_image', 'image_input_token', 'image_output_token', 'image_result', 'image_pixel',
      'image_megapixel', 'audio_input_token', 'audio_output_token', 'audio_input_second',
      'audio_output_second', 'audio_input_minute', 'audio_output_minute', 'tts_input_character',
      'speech_character', 'stt_audio_minute', 'video_input_token', 'video_output_token',
      'video_input_second', 'video_output_second', 'video_result', 'music_output_second',
      'sfx_result', 'rerank_search', 'rerank_document', 'api_request', 'api_result', 'api_item',
      'tool_call', 'web_search_call', 'file_search_call', 'code_interpreter_session',
      'container_session', 'storage_gb_day', 'bandwidth_gb', 'unknown',
    ];
    for (const code of codes) {
      for (const locale of ['en', 'zh'] as const) {
        const t = translatorFor(locale);
        const label = pricingMeterDisplayName({ meterCode: code }, t);
        expect(label, `${code} (${locale})`).not.toBe(`pricing.meter.${code}`);
        expect(label, `${code} (${locale})`).not.toBe(humanizeCode(code));
      }
    }
  });

  it('falls back to a humanized code when the catalog ships an unmapped meter', () => {
    const zh = translatorFor('zh');
    expect(pricingMeterDisplayName({ meterCode: 'future_meter_kind', meterDisplayName: 'Future meter' }, zh))
      .toBe('Future Meter Kind');
    expect(pricingMeterDisplayName({ meterCode: '', meterDisplayName: 'Catalog only' }, zh)).toBe('Catalog only');
  });
});

describe('pricing operation display names', () => {
  it('localizes catalog operation codes instead of leaking the English display name', () => {
    const zh = translatorFor('zh');
    const en = translatorFor('en');
    const operation = { operationCode: 'inference.generate', operationDisplayName: 'inference generate' };
    expect(pricingOperationDisplayName(operation, zh)).toBe('推理生成');
    expect(pricingOperationDisplayName(operation, en)).toBe('Inference generate');
    expect(pricingOperationDisplayName({ operationCode: 'video.generate', operationDisplayName: 'video generate' }, zh))
      .toBe('视频生成');
  });

  it('keeps every pricing catalog operation code translatable', () => {
    const codes = [
      'audio.generate', 'audio.transcribe', 'embedding.create', 'image.generate',
      'inference.generate', 'model.invoke', 'music.generate', 'sound.generate',
      'speech.synthesize', 'video.generate', 'chat.completions', 'responses.create',
    ];
    for (const code of codes) {
      for (const locale of ['en', 'zh'] as const) {
        const t = translatorFor(locale);
        const label = pricingOperationDisplayName({ operationCode: code }, t);
        const normalizedKey = `pricing.operation.${code.replace(/[^a-z0-9]+/gu, '_')}`;
        expect(label, `${code} (${locale})`).not.toBe(normalizedKey);
        expect(label, `${code} (${locale})`).not.toBe(humanizeCode(code));
      }
    }
  });

  it('falls back to the catalog display name or humanized code for unmapped operations', () => {
    const zh = translatorFor('zh');
    expect(pricingOperationDisplayName({ operationCode: '', operationDisplayName: 'Catalog only' }, zh))
      .toBe('Catalog only');
    expect(pricingOperationDisplayName({ operationCode: 'future.operation', operationDisplayName: '' }, zh))
      .toBe('Future Operation');
  });
});
