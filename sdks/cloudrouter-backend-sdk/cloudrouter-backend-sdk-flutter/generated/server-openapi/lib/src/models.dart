Map<String, dynamic>? _sdkworkAsMap(dynamic value) {
  if (value is Map<String, dynamic>) {
    return value;
  }
  if (value is Map) {
    return value.map((key, item) => MapEntry(key.toString(), item));
  }
  return null;
}

List<dynamic>? _sdkworkAsList(dynamic value) {
  return value is List ? value : null;
}

class AdminAnalyticsInsight {
  final String detail;
  final String key;
  final String severity;
  final String title;
  final String value;

  AdminAnalyticsInsight({
    required this.detail,
    required this.key,
    required this.severity,
    required this.title,
    required this.value
  });

  factory AdminAnalyticsInsight.fromJson(Map<String, dynamic> json) {
    return AdminAnalyticsInsight(
      detail: (() {
        final value = json['detail']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsInsight.detail is required');
        }
        return value;
      })(),
      key: (() {
        final value = json['key']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsInsight.key is required');
        }
        return value;
      })(),
      severity: (() {
        final value = json['severity']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsInsight.severity is required');
        }
        return value;
      })(),
      title: (() {
        final value = json['title']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsInsight.title is required');
        }
        return value;
      })(),
      value: (() {
        final value = json['value']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsInsight.value is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'detail': detail,
      'key': key,
      'severity': severity,
      'title': title,
      'value': value,
    };
  }
}

class AdminAnalyticsModelRankItem {
  final String averageTokensPerRequest;
  final String catalogKey;
  final String errorRate;
  final String modality;
  final String model;
  final String points;
  final int rank;
  final String requestCount;
  final String totalTokens;
  final String upstreamCost;
  final String userCount;
  final String vendor;

  AdminAnalyticsModelRankItem({
    required this.averageTokensPerRequest,
    required this.catalogKey,
    required this.errorRate,
    required this.modality,
    required this.model,
    required this.points,
    required this.rank,
    required this.requestCount,
    required this.totalTokens,
    required this.upstreamCost,
    required this.userCount,
    required this.vendor
  });

  factory AdminAnalyticsModelRankItem.fromJson(Map<String, dynamic> json) {
    return AdminAnalyticsModelRankItem(
      averageTokensPerRequest: (() {
        final value = json['averageTokensPerRequest']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsModelRankItem.averageTokensPerRequest is required');
        }
        return value;
      })(),
      catalogKey: (() {
        final value = json['catalogKey']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsModelRankItem.catalogKey is required');
        }
        return value;
      })(),
      errorRate: (() {
        final value = json['errorRate']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsModelRankItem.errorRate is required');
        }
        return value;
      })(),
      modality: (() {
        final value = json['modality']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsModelRankItem.modality is required');
        }
        return value;
      })(),
      model: (() {
        final value = json['model']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsModelRankItem.model is required');
        }
        return value;
      })(),
      points: (() {
        final value = json['points']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsModelRankItem.points is required');
        }
        return value;
      })(),
      rank: (() {
        final value = json['rank'];
        if (value is! int) {
          throw FormatException('AdminAnalyticsModelRankItem.rank is required');
        }
        return value;
      })(),
      requestCount: (() {
        final value = json['requestCount']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsModelRankItem.requestCount is required');
        }
        return value;
      })(),
      totalTokens: (() {
        final value = json['totalTokens']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsModelRankItem.totalTokens is required');
        }
        return value;
      })(),
      upstreamCost: (() {
        final value = json['upstreamCost']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsModelRankItem.upstreamCost is required');
        }
        return value;
      })(),
      userCount: (() {
        final value = json['userCount']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsModelRankItem.userCount is required');
        }
        return value;
      })(),
      vendor: (() {
        final value = json['vendor']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsModelRankItem.vendor is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'averageTokensPerRequest': averageTokensPerRequest,
      'catalogKey': catalogKey,
      'errorRate': errorRate,
      'modality': modality,
      'model': model,
      'points': points,
      'rank': rank,
      'requestCount': requestCount,
      'totalTokens': totalTokens,
      'upstreamCost': upstreamCost,
      'userCount': userCount,
      'vendor': vendor,
    };
  }
}

class AdminAnalyticsModelRankings {
  final List<AdminAnalyticsModelRankItem> points;
  final List<AdminAnalyticsModelRankItem> requests;
  final List<AdminAnalyticsModelRankItem> tokens;

  AdminAnalyticsModelRankings({
    required this.points,
    required this.requests,
    required this.tokens
  });

  factory AdminAnalyticsModelRankings.fromJson(Map<String, dynamic> json) {
    return AdminAnalyticsModelRankings(
      points: (() {
        final list = _sdkworkAsList(json['points']);
        if (list == null) {
          throw FormatException('AdminAnalyticsModelRankings.points is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminAnalyticsModelRankItem.fromJson(map);
      })())
            .whereType<AdminAnalyticsModelRankItem>()
            .toList();
      })(),
      requests: (() {
        final list = _sdkworkAsList(json['requests']);
        if (list == null) {
          throw FormatException('AdminAnalyticsModelRankings.requests is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminAnalyticsModelRankItem.fromJson(map);
      })())
            .whereType<AdminAnalyticsModelRankItem>()
            .toList();
      })(),
      tokens: (() {
        final list = _sdkworkAsList(json['tokens']);
        if (list == null) {
          throw FormatException('AdminAnalyticsModelRankings.tokens is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminAnalyticsModelRankItem.fromJson(map);
      })())
            .whereType<AdminAnalyticsModelRankItem>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'points': points.map((item) => item.toJson()).toList(),
      'requests': requests.map((item) => item.toJson()).toList(),
      'tokens': tokens.map((item) => item.toJson()).toList(),
    };
  }
}

class AdminAnalyticsOverview {
  final String endTime;
  final List<AdminAnalyticsInsight> insights;
  final List<AdminAnalyticsPieItem> modalityDistribution;
  final List<AdminAnalyticsPieItem> modelDistribution;
  final AdminAnalyticsModelRankings modelRankings;
  final int rankingSize;
  final String startTime;
  final AdminAnalyticsSummary summary;
  final String timeRange;
  final List<AdminAnalyticsTrendPoint> trend;
  final AdminAnalyticsUserRankings userRankings;

  AdminAnalyticsOverview({
    required this.endTime,
    required this.insights,
    required this.modalityDistribution,
    required this.modelDistribution,
    required this.modelRankings,
    required this.rankingSize,
    required this.startTime,
    required this.summary,
    required this.timeRange,
    required this.trend,
    required this.userRankings
  });

  factory AdminAnalyticsOverview.fromJson(Map<String, dynamic> json) {
    return AdminAnalyticsOverview(
      endTime: (() {
        final value = json['endTime']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsOverview.endTime is required');
        }
        return value;
      })(),
      insights: (() {
        final list = _sdkworkAsList(json['insights']);
        if (list == null) {
          throw FormatException('AdminAnalyticsOverview.insights is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminAnalyticsInsight.fromJson(map);
      })())
            .whereType<AdminAnalyticsInsight>()
            .toList();
      })(),
      modalityDistribution: (() {
        final list = _sdkworkAsList(json['modalityDistribution']);
        if (list == null) {
          throw FormatException('AdminAnalyticsOverview.modalityDistribution is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminAnalyticsPieItem.fromJson(map);
      })())
            .whereType<AdminAnalyticsPieItem>()
            .toList();
      })(),
      modelDistribution: (() {
        final list = _sdkworkAsList(json['modelDistribution']);
        if (list == null) {
          throw FormatException('AdminAnalyticsOverview.modelDistribution is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminAnalyticsPieItem.fromJson(map);
      })())
            .whereType<AdminAnalyticsPieItem>()
            .toList();
      })(),
      modelRankings: (() {
        final map = _sdkworkAsMap(json['modelRankings']);
        if (map == null) {
          throw FormatException('AdminAnalyticsOverview.modelRankings is required');
        }
        return AdminAnalyticsModelRankings.fromJson(map);
      })(),
      rankingSize: (() {
        final value = json['rankingSize'];
        if (value is! int) {
          throw FormatException('AdminAnalyticsOverview.rankingSize is required');
        }
        return value;
      })(),
      startTime: (() {
        final value = json['startTime']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsOverview.startTime is required');
        }
        return value;
      })(),
      summary: (() {
        final map = _sdkworkAsMap(json['summary']);
        if (map == null) {
          throw FormatException('AdminAnalyticsOverview.summary is required');
        }
        return AdminAnalyticsSummary.fromJson(map);
      })(),
      timeRange: (() {
        final value = json['timeRange']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsOverview.timeRange is required');
        }
        return value;
      })(),
      trend: (() {
        final list = _sdkworkAsList(json['trend']);
        if (list == null) {
          throw FormatException('AdminAnalyticsOverview.trend is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminAnalyticsTrendPoint.fromJson(map);
      })())
            .whereType<AdminAnalyticsTrendPoint>()
            .toList();
      })(),
      userRankings: (() {
        final map = _sdkworkAsMap(json['userRankings']);
        if (map == null) {
          throw FormatException('AdminAnalyticsOverview.userRankings is required');
        }
        return AdminAnalyticsUserRankings.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'endTime': endTime,
      'insights': insights.map((item) => item.toJson()).toList(),
      'modalityDistribution': modalityDistribution.map((item) => item.toJson()).toList(),
      'modelDistribution': modelDistribution.map((item) => item.toJson()).toList(),
      'modelRankings': modelRankings.toJson(),
      'rankingSize': rankingSize,
      'startTime': startTime,
      'summary': summary.toJson(),
      'timeRange': timeRange,
      'trend': trend.map((item) => item.toJson()).toList(),
      'userRankings': userRankings.toJson(),
    };
  }
}

class AdminAnalyticsPieItem {
  final String color;
  final String name;
  final String value;

  AdminAnalyticsPieItem({
    required this.color,
    required this.name,
    required this.value
  });

  factory AdminAnalyticsPieItem.fromJson(Map<String, dynamic> json) {
    return AdminAnalyticsPieItem(
      color: (() {
        final value = json['color']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsPieItem.color is required');
        }
        return value;
      })(),
      name: (() {
        final value = json['name']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsPieItem.name is required');
        }
        return value;
      })(),
      value: (() {
        final value = json['value']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsPieItem.value is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'color': color,
      'name': name,
      'value': value,
    };
  }
}

class AdminAnalyticsSummary {
  final String activeModels;
  final String activeUsers;
  final String averagePointsPerRequest;
  final String averageTokensPerRequest;
  final String errorRate;
  final String failedRequests;
  final String successfulRequests;
  final String totalPoints;
  final String totalRequests;
  final String totalTokens;
  final String totalUsers;
  final String upstreamCost;

  AdminAnalyticsSummary({
    required this.activeModels,
    required this.activeUsers,
    required this.averagePointsPerRequest,
    required this.averageTokensPerRequest,
    required this.errorRate,
    required this.failedRequests,
    required this.successfulRequests,
    required this.totalPoints,
    required this.totalRequests,
    required this.totalTokens,
    required this.totalUsers,
    required this.upstreamCost
  });

  factory AdminAnalyticsSummary.fromJson(Map<String, dynamic> json) {
    return AdminAnalyticsSummary(
      activeModels: (() {
        final value = json['activeModels']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsSummary.activeModels is required');
        }
        return value;
      })(),
      activeUsers: (() {
        final value = json['activeUsers']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsSummary.activeUsers is required');
        }
        return value;
      })(),
      averagePointsPerRequest: (() {
        final value = json['averagePointsPerRequest']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsSummary.averagePointsPerRequest is required');
        }
        return value;
      })(),
      averageTokensPerRequest: (() {
        final value = json['averageTokensPerRequest']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsSummary.averageTokensPerRequest is required');
        }
        return value;
      })(),
      errorRate: (() {
        final value = json['errorRate']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsSummary.errorRate is required');
        }
        return value;
      })(),
      failedRequests: (() {
        final value = json['failedRequests']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsSummary.failedRequests is required');
        }
        return value;
      })(),
      successfulRequests: (() {
        final value = json['successfulRequests']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsSummary.successfulRequests is required');
        }
        return value;
      })(),
      totalPoints: (() {
        final value = json['totalPoints']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsSummary.totalPoints is required');
        }
        return value;
      })(),
      totalRequests: (() {
        final value = json['totalRequests']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsSummary.totalRequests is required');
        }
        return value;
      })(),
      totalTokens: (() {
        final value = json['totalTokens']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsSummary.totalTokens is required');
        }
        return value;
      })(),
      totalUsers: (() {
        final value = json['totalUsers']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsSummary.totalUsers is required');
        }
        return value;
      })(),
      upstreamCost: (() {
        final value = json['upstreamCost']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsSummary.upstreamCost is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'activeModels': activeModels,
      'activeUsers': activeUsers,
      'averagePointsPerRequest': averagePointsPerRequest,
      'averageTokensPerRequest': averageTokensPerRequest,
      'errorRate': errorRate,
      'failedRequests': failedRequests,
      'successfulRequests': successfulRequests,
      'totalPoints': totalPoints,
      'totalRequests': totalRequests,
      'totalTokens': totalTokens,
      'totalUsers': totalUsers,
      'upstreamCost': upstreamCost,
    };
  }
}

class AdminAnalyticsTrendPoint {
  final String points;
  final String requests;
  final String time;
  final String tokens;
  final String users;

  AdminAnalyticsTrendPoint({
    required this.points,
    required this.requests,
    required this.time,
    required this.tokens,
    required this.users
  });

  factory AdminAnalyticsTrendPoint.fromJson(Map<String, dynamic> json) {
    return AdminAnalyticsTrendPoint(
      points: (() {
        final value = json['points']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsTrendPoint.points is required');
        }
        return value;
      })(),
      requests: (() {
        final value = json['requests']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsTrendPoint.requests is required');
        }
        return value;
      })(),
      time: (() {
        final value = json['time']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsTrendPoint.time is required');
        }
        return value;
      })(),
      tokens: (() {
        final value = json['tokens']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsTrendPoint.tokens is required');
        }
        return value;
      })(),
      users: (() {
        final value = json['users']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsTrendPoint.users is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'points': points,
      'requests': requests,
      'time': time,
      'tokens': tokens,
      'users': users,
    };
  }
}

class AdminAnalyticsUserRankItem {
  final String? email;
  final List<AdminAnalyticsPieItem> modelDistribution;
  final String points;
  final int rank;
  final String requestCount;
  final String totalTokens;
  final String userId;
  final String userName;

  AdminAnalyticsUserRankItem({
    this.email,
    required this.modelDistribution,
    required this.points,
    required this.rank,
    required this.requestCount,
    required this.totalTokens,
    required this.userId,
    required this.userName
  });

  factory AdminAnalyticsUserRankItem.fromJson(Map<String, dynamic> json) {
    return AdminAnalyticsUserRankItem(
      email: json['email']?.toString(),
      modelDistribution: (() {
        final list = _sdkworkAsList(json['modelDistribution']);
        if (list == null) {
          throw FormatException('AdminAnalyticsUserRankItem.modelDistribution is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminAnalyticsPieItem.fromJson(map);
      })())
            .whereType<AdminAnalyticsPieItem>()
            .toList();
      })(),
      points: (() {
        final value = json['points']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsUserRankItem.points is required');
        }
        return value;
      })(),
      rank: (() {
        final value = json['rank'];
        if (value is! int) {
          throw FormatException('AdminAnalyticsUserRankItem.rank is required');
        }
        return value;
      })(),
      requestCount: (() {
        final value = json['requestCount']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsUserRankItem.requestCount is required');
        }
        return value;
      })(),
      totalTokens: (() {
        final value = json['totalTokens']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsUserRankItem.totalTokens is required');
        }
        return value;
      })(),
      userId: (() {
        final value = json['userId']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsUserRankItem.userId is required');
        }
        return value;
      })(),
      userName: (() {
        final value = json['userName']?.toString();
        if (value == null) {
          throw FormatException('AdminAnalyticsUserRankItem.userName is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'email': email,
      'modelDistribution': modelDistribution.map((item) => item.toJson()).toList(),
      'points': points,
      'rank': rank,
      'requestCount': requestCount,
      'totalTokens': totalTokens,
      'userId': userId,
      'userName': userName,
    };
  }
}

class AdminAnalyticsUserRankings {
  final List<AdminAnalyticsUserRankItem> points;
  final List<AdminAnalyticsUserRankItem> requests;
  final List<AdminAnalyticsUserRankItem> tokens;

  AdminAnalyticsUserRankings({
    required this.points,
    required this.requests,
    required this.tokens
  });

  factory AdminAnalyticsUserRankings.fromJson(Map<String, dynamic> json) {
    return AdminAnalyticsUserRankings(
      points: (() {
        final list = _sdkworkAsList(json['points']);
        if (list == null) {
          throw FormatException('AdminAnalyticsUserRankings.points is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminAnalyticsUserRankItem.fromJson(map);
      })())
            .whereType<AdminAnalyticsUserRankItem>()
            .toList();
      })(),
      requests: (() {
        final list = _sdkworkAsList(json['requests']);
        if (list == null) {
          throw FormatException('AdminAnalyticsUserRankings.requests is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminAnalyticsUserRankItem.fromJson(map);
      })())
            .whereType<AdminAnalyticsUserRankItem>()
            .toList();
      })(),
      tokens: (() {
        final list = _sdkworkAsList(json['tokens']);
        if (list == null) {
          throw FormatException('AdminAnalyticsUserRankings.tokens is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminAnalyticsUserRankItem.fromJson(map);
      })())
            .whereType<AdminAnalyticsUserRankItem>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'points': points.map((item) => item.toJson()).toList(),
      'requests': requests.map((item) => item.toJson()).toList(),
      'tokens': tokens.map((item) => item.toJson()).toList(),
    };
  }
}

class AdminAppSettingsResponse {
  final String accentColor;
  final Map<String, dynamic> adminModules;
  final String brandColor;
  final MediaResource? communityGroupQrCode;
  final bool? communityGroupQrCodeEnabled;
  final String customCss;
  final String description;
  final Map<String, String> descriptionI18n;
  final String docsUrl;
  final MediaResource? douyinQrCode;
  final bool? douyinQrCodeEnabled;
  final Map<String, dynamic> downloads;
  final MediaResource favicon;
  final bool? footerBrandEnabled;
  final bool? footerCompanyLinksEnabled;
  final String footerCopyright;
  final Map<String, String> footerCopyrightI18n;
  final bool? footerLegalEnabled;
  final bool? footerNewsletterEnabled;
  final bool? footerProductLinksEnabled;
  final bool? footerQrCodesEnabled;
  final bool? footerResourceLinksEnabled;
  final bool? footerSocialBilibiliEnabled;
  final String? footerSocialBilibiliUrl;
  final bool? footerSocialDiscordEnabled;
  final String? footerSocialDiscordUrl;
  final bool? footerSocialDouyinEnabled;
  final String? footerSocialDouyinUrl;
  final bool? footerSocialEmailEnabled;
  final String? footerSocialEmailUrl;
  final bool? footerSocialEnabled;
  final bool? footerSocialGithubEnabled;
  final String? footerSocialGithubUrl;
  final bool? footerSocialLinkedinEnabled;
  final String? footerSocialLinkedinUrl;
  final bool? footerSocialTelegramEnabled;
  final String? footerSocialTelegramUrl;
  final bool? footerSocialTwitterEnabled;
  final String? footerSocialTwitterUrl;
  final bool? footerSocialWeiboEnabled;
  final String? footerSocialWeiboUrl;
  final bool? footerSocialXiaohongshuEnabled;
  final String? footerSocialXiaohongshuUrl;
  final bool? footerSocialYoutubeEnabled;
  final String? footerSocialYoutubeUrl;
  final bool? footerSocialZhihuEnabled;
  final String? footerSocialZhihuUrl;
  final Map<String, dynamic> homepage;
  final MediaResource icon;
  final String icpRecordNumber;
  final String icpRecordUrl;
  final MediaResource logo;
  final bool membershipEnabled;
  final MediaResource? officialAccountQrCode;
  final bool? officialAccountQrCodeEnabled;
  final String policeRecordNumber;
  final String policeRecordUrl;
  final String privacyUrl;
  final String seoDescription;
  final Map<String, String> seoDescriptionI18n;
  final String seoTitle;
  final Map<String, String> seoTitleI18n;
  final String shortName;
  final Map<String, String> shortNameI18n;
  final String siteName;
  final Map<String, String> siteNameI18n;
  final String supportUrl;
  final String termsUrl;
  final MediaResource? videoChannelQrCode;
  final bool? videoChannelQrCodeEnabled;

  AdminAppSettingsResponse({
    required this.accentColor,
    required this.adminModules,
    required this.brandColor,
    this.communityGroupQrCode,
    this.communityGroupQrCodeEnabled,
    required this.customCss,
    required this.description,
    required this.descriptionI18n,
    required this.docsUrl,
    this.douyinQrCode,
    this.douyinQrCodeEnabled,
    required this.downloads,
    required this.favicon,
    this.footerBrandEnabled,
    this.footerCompanyLinksEnabled,
    required this.footerCopyright,
    required this.footerCopyrightI18n,
    this.footerLegalEnabled,
    this.footerNewsletterEnabled,
    this.footerProductLinksEnabled,
    this.footerQrCodesEnabled,
    this.footerResourceLinksEnabled,
    this.footerSocialBilibiliEnabled,
    this.footerSocialBilibiliUrl,
    this.footerSocialDiscordEnabled,
    this.footerSocialDiscordUrl,
    this.footerSocialDouyinEnabled,
    this.footerSocialDouyinUrl,
    this.footerSocialEmailEnabled,
    this.footerSocialEmailUrl,
    this.footerSocialEnabled,
    this.footerSocialGithubEnabled,
    this.footerSocialGithubUrl,
    this.footerSocialLinkedinEnabled,
    this.footerSocialLinkedinUrl,
    this.footerSocialTelegramEnabled,
    this.footerSocialTelegramUrl,
    this.footerSocialTwitterEnabled,
    this.footerSocialTwitterUrl,
    this.footerSocialWeiboEnabled,
    this.footerSocialWeiboUrl,
    this.footerSocialXiaohongshuEnabled,
    this.footerSocialXiaohongshuUrl,
    this.footerSocialYoutubeEnabled,
    this.footerSocialYoutubeUrl,
    this.footerSocialZhihuEnabled,
    this.footerSocialZhihuUrl,
    required this.homepage,
    required this.icon,
    required this.icpRecordNumber,
    required this.icpRecordUrl,
    required this.logo,
    required this.membershipEnabled,
    this.officialAccountQrCode,
    this.officialAccountQrCodeEnabled,
    required this.policeRecordNumber,
    required this.policeRecordUrl,
    required this.privacyUrl,
    required this.seoDescription,
    required this.seoDescriptionI18n,
    required this.seoTitle,
    required this.seoTitleI18n,
    required this.shortName,
    required this.shortNameI18n,
    required this.siteName,
    required this.siteNameI18n,
    required this.supportUrl,
    required this.termsUrl,
    this.videoChannelQrCode,
    this.videoChannelQrCodeEnabled
  });

  factory AdminAppSettingsResponse.fromJson(Map<String, dynamic> json) {
    return AdminAppSettingsResponse(
      accentColor: (() {
        final value = json['accentColor']?.toString();
        if (value == null) {
          throw FormatException('AdminAppSettingsResponse.accentColor is required');
        }
        return value;
      })(),
      adminModules: (() {
        final map = _sdkworkAsMap(json['adminModules']);
        if (map == null) {
          throw FormatException('AdminAppSettingsResponse.adminModules is required');
        }
        return map;
      })(),
      brandColor: (() {
        final value = json['brandColor']?.toString();
        if (value == null) {
          throw FormatException('AdminAppSettingsResponse.brandColor is required');
        }
        return value;
      })(),
      communityGroupQrCode: (() {
        final map = _sdkworkAsMap(json['communityGroupQrCode']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      communityGroupQrCodeEnabled: json['communityGroupQrCodeEnabled'] is bool ? json['communityGroupQrCodeEnabled'] : null,
      customCss: (() {
        final value = json['customCss']?.toString();
        if (value == null) {
          throw FormatException('AdminAppSettingsResponse.customCss is required');
        }
        return value;
      })(),
      description: (() {
        final value = json['description']?.toString();
        if (value == null) {
          throw FormatException('AdminAppSettingsResponse.description is required');
        }
        return value;
      })(),
      descriptionI18n: (() {
        final map = _sdkworkAsMap(json['descriptionI18n']);
        if (map == null) {
          throw FormatException('AdminAppSettingsResponse.descriptionI18n is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      docsUrl: (() {
        final value = json['docsUrl']?.toString();
        if (value == null) {
          throw FormatException('AdminAppSettingsResponse.docsUrl is required');
        }
        return value;
      })(),
      douyinQrCode: (() {
        final map = _sdkworkAsMap(json['douyinQrCode']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      douyinQrCodeEnabled: json['douyinQrCodeEnabled'] is bool ? json['douyinQrCodeEnabled'] : null,
      downloads: (() {
        final map = _sdkworkAsMap(json['downloads']);
        if (map == null) {
          throw FormatException('AdminAppSettingsResponse.downloads is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      favicon: (() {
        final map = _sdkworkAsMap(json['favicon']);
        if (map == null) {
          throw FormatException('AdminAppSettingsResponse.favicon is required');
        }
        return MediaResource.fromJson(map);
      })(),
      footerBrandEnabled: json['footerBrandEnabled'] is bool ? json['footerBrandEnabled'] : null,
      footerCompanyLinksEnabled: json['footerCompanyLinksEnabled'] is bool ? json['footerCompanyLinksEnabled'] : null,
      footerCopyright: (() {
        final value = json['footerCopyright']?.toString();
        if (value == null) {
          throw FormatException('AdminAppSettingsResponse.footerCopyright is required');
        }
        return value;
      })(),
      footerCopyrightI18n: (() {
        final map = _sdkworkAsMap(json['footerCopyrightI18n']);
        if (map == null) {
          throw FormatException('AdminAppSettingsResponse.footerCopyrightI18n is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      footerLegalEnabled: json['footerLegalEnabled'] is bool ? json['footerLegalEnabled'] : null,
      footerNewsletterEnabled: json['footerNewsletterEnabled'] is bool ? json['footerNewsletterEnabled'] : null,
      footerProductLinksEnabled: json['footerProductLinksEnabled'] is bool ? json['footerProductLinksEnabled'] : null,
      footerQrCodesEnabled: json['footerQrCodesEnabled'] is bool ? json['footerQrCodesEnabled'] : null,
      footerResourceLinksEnabled: json['footerResourceLinksEnabled'] is bool ? json['footerResourceLinksEnabled'] : null,
      footerSocialBilibiliEnabled: json['footerSocialBilibiliEnabled'] is bool ? json['footerSocialBilibiliEnabled'] : null,
      footerSocialBilibiliUrl: json['footerSocialBilibiliUrl']?.toString(),
      footerSocialDiscordEnabled: json['footerSocialDiscordEnabled'] is bool ? json['footerSocialDiscordEnabled'] : null,
      footerSocialDiscordUrl: json['footerSocialDiscordUrl']?.toString(),
      footerSocialDouyinEnabled: json['footerSocialDouyinEnabled'] is bool ? json['footerSocialDouyinEnabled'] : null,
      footerSocialDouyinUrl: json['footerSocialDouyinUrl']?.toString(),
      footerSocialEmailEnabled: json['footerSocialEmailEnabled'] is bool ? json['footerSocialEmailEnabled'] : null,
      footerSocialEmailUrl: json['footerSocialEmailUrl']?.toString(),
      footerSocialEnabled: json['footerSocialEnabled'] is bool ? json['footerSocialEnabled'] : null,
      footerSocialGithubEnabled: json['footerSocialGithubEnabled'] is bool ? json['footerSocialGithubEnabled'] : null,
      footerSocialGithubUrl: json['footerSocialGithubUrl']?.toString(),
      footerSocialLinkedinEnabled: json['footerSocialLinkedinEnabled'] is bool ? json['footerSocialLinkedinEnabled'] : null,
      footerSocialLinkedinUrl: json['footerSocialLinkedinUrl']?.toString(),
      footerSocialTelegramEnabled: json['footerSocialTelegramEnabled'] is bool ? json['footerSocialTelegramEnabled'] : null,
      footerSocialTelegramUrl: json['footerSocialTelegramUrl']?.toString(),
      footerSocialTwitterEnabled: json['footerSocialTwitterEnabled'] is bool ? json['footerSocialTwitterEnabled'] : null,
      footerSocialTwitterUrl: json['footerSocialTwitterUrl']?.toString(),
      footerSocialWeiboEnabled: json['footerSocialWeiboEnabled'] is bool ? json['footerSocialWeiboEnabled'] : null,
      footerSocialWeiboUrl: json['footerSocialWeiboUrl']?.toString(),
      footerSocialXiaohongshuEnabled: json['footerSocialXiaohongshuEnabled'] is bool ? json['footerSocialXiaohongshuEnabled'] : null,
      footerSocialXiaohongshuUrl: json['footerSocialXiaohongshuUrl']?.toString(),
      footerSocialYoutubeEnabled: json['footerSocialYoutubeEnabled'] is bool ? json['footerSocialYoutubeEnabled'] : null,
      footerSocialYoutubeUrl: json['footerSocialYoutubeUrl']?.toString(),
      footerSocialZhihuEnabled: json['footerSocialZhihuEnabled'] is bool ? json['footerSocialZhihuEnabled'] : null,
      footerSocialZhihuUrl: json['footerSocialZhihuUrl']?.toString(),
      homepage: (() {
        final map = _sdkworkAsMap(json['homepage']);
        if (map == null) {
          throw FormatException('AdminAppSettingsResponse.homepage is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      icon: (() {
        final map = _sdkworkAsMap(json['icon']);
        if (map == null) {
          throw FormatException('AdminAppSettingsResponse.icon is required');
        }
        return MediaResource.fromJson(map);
      })(),
      icpRecordNumber: (() {
        final value = json['icpRecordNumber']?.toString();
        if (value == null) {
          throw FormatException('AdminAppSettingsResponse.icpRecordNumber is required');
        }
        return value;
      })(),
      icpRecordUrl: (() {
        final value = json['icpRecordUrl']?.toString();
        if (value == null) {
          throw FormatException('AdminAppSettingsResponse.icpRecordUrl is required');
        }
        return value;
      })(),
      logo: (() {
        final map = _sdkworkAsMap(json['logo']);
        if (map == null) {
          throw FormatException('AdminAppSettingsResponse.logo is required');
        }
        return MediaResource.fromJson(map);
      })(),
      membershipEnabled: (() {
        final value = json['membershipEnabled'];
        if (value is! bool) {
          throw FormatException('AdminAppSettingsResponse.membershipEnabled is required');
        }
        return value;
      })(),
      officialAccountQrCode: (() {
        final map = _sdkworkAsMap(json['officialAccountQrCode']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      officialAccountQrCodeEnabled: json['officialAccountQrCodeEnabled'] is bool ? json['officialAccountQrCodeEnabled'] : null,
      policeRecordNumber: (() {
        final value = json['policeRecordNumber']?.toString();
        if (value == null) {
          throw FormatException('AdminAppSettingsResponse.policeRecordNumber is required');
        }
        return value;
      })(),
      policeRecordUrl: (() {
        final value = json['policeRecordUrl']?.toString();
        if (value == null) {
          throw FormatException('AdminAppSettingsResponse.policeRecordUrl is required');
        }
        return value;
      })(),
      privacyUrl: (() {
        final value = json['privacyUrl']?.toString();
        if (value == null) {
          throw FormatException('AdminAppSettingsResponse.privacyUrl is required');
        }
        return value;
      })(),
      seoDescription: (() {
        final value = json['seoDescription']?.toString();
        if (value == null) {
          throw FormatException('AdminAppSettingsResponse.seoDescription is required');
        }
        return value;
      })(),
      seoDescriptionI18n: (() {
        final map = _sdkworkAsMap(json['seoDescriptionI18n']);
        if (map == null) {
          throw FormatException('AdminAppSettingsResponse.seoDescriptionI18n is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      seoTitle: (() {
        final value = json['seoTitle']?.toString();
        if (value == null) {
          throw FormatException('AdminAppSettingsResponse.seoTitle is required');
        }
        return value;
      })(),
      seoTitleI18n: (() {
        final map = _sdkworkAsMap(json['seoTitleI18n']);
        if (map == null) {
          throw FormatException('AdminAppSettingsResponse.seoTitleI18n is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      shortName: (() {
        final value = json['shortName']?.toString();
        if (value == null) {
          throw FormatException('AdminAppSettingsResponse.shortName is required');
        }
        return value;
      })(),
      shortNameI18n: (() {
        final map = _sdkworkAsMap(json['shortNameI18n']);
        if (map == null) {
          throw FormatException('AdminAppSettingsResponse.shortNameI18n is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      siteName: (() {
        final value = json['siteName']?.toString();
        if (value == null) {
          throw FormatException('AdminAppSettingsResponse.siteName is required');
        }
        return value;
      })(),
      siteNameI18n: (() {
        final map = _sdkworkAsMap(json['siteNameI18n']);
        if (map == null) {
          throw FormatException('AdminAppSettingsResponse.siteNameI18n is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      supportUrl: (() {
        final value = json['supportUrl']?.toString();
        if (value == null) {
          throw FormatException('AdminAppSettingsResponse.supportUrl is required');
        }
        return value;
      })(),
      termsUrl: (() {
        final value = json['termsUrl']?.toString();
        if (value == null) {
          throw FormatException('AdminAppSettingsResponse.termsUrl is required');
        }
        return value;
      })(),
      videoChannelQrCode: (() {
        final map = _sdkworkAsMap(json['videoChannelQrCode']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      videoChannelQrCodeEnabled: json['videoChannelQrCodeEnabled'] is bool ? json['videoChannelQrCodeEnabled'] : null
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accentColor': accentColor,
      'adminModules': adminModules,
      'brandColor': brandColor,
      'communityGroupQrCode': communityGroupQrCode?.toJson(),
      'communityGroupQrCodeEnabled': communityGroupQrCodeEnabled,
      'customCss': customCss,
      'description': description,
      'descriptionI18n': descriptionI18n.map((key, item) => MapEntry(key, item)),
      'docsUrl': docsUrl,
      'douyinQrCode': douyinQrCode?.toJson(),
      'douyinQrCodeEnabled': douyinQrCodeEnabled,
      'downloads': downloads.map((key, item) => MapEntry(key, item)),
      'favicon': favicon.toJson(),
      'footerBrandEnabled': footerBrandEnabled,
      'footerCompanyLinksEnabled': footerCompanyLinksEnabled,
      'footerCopyright': footerCopyright,
      'footerCopyrightI18n': footerCopyrightI18n.map((key, item) => MapEntry(key, item)),
      'footerLegalEnabled': footerLegalEnabled,
      'footerNewsletterEnabled': footerNewsletterEnabled,
      'footerProductLinksEnabled': footerProductLinksEnabled,
      'footerQrCodesEnabled': footerQrCodesEnabled,
      'footerResourceLinksEnabled': footerResourceLinksEnabled,
      'footerSocialBilibiliEnabled': footerSocialBilibiliEnabled,
      'footerSocialBilibiliUrl': footerSocialBilibiliUrl,
      'footerSocialDiscordEnabled': footerSocialDiscordEnabled,
      'footerSocialDiscordUrl': footerSocialDiscordUrl,
      'footerSocialDouyinEnabled': footerSocialDouyinEnabled,
      'footerSocialDouyinUrl': footerSocialDouyinUrl,
      'footerSocialEmailEnabled': footerSocialEmailEnabled,
      'footerSocialEmailUrl': footerSocialEmailUrl,
      'footerSocialEnabled': footerSocialEnabled,
      'footerSocialGithubEnabled': footerSocialGithubEnabled,
      'footerSocialGithubUrl': footerSocialGithubUrl,
      'footerSocialLinkedinEnabled': footerSocialLinkedinEnabled,
      'footerSocialLinkedinUrl': footerSocialLinkedinUrl,
      'footerSocialTelegramEnabled': footerSocialTelegramEnabled,
      'footerSocialTelegramUrl': footerSocialTelegramUrl,
      'footerSocialTwitterEnabled': footerSocialTwitterEnabled,
      'footerSocialTwitterUrl': footerSocialTwitterUrl,
      'footerSocialWeiboEnabled': footerSocialWeiboEnabled,
      'footerSocialWeiboUrl': footerSocialWeiboUrl,
      'footerSocialXiaohongshuEnabled': footerSocialXiaohongshuEnabled,
      'footerSocialXiaohongshuUrl': footerSocialXiaohongshuUrl,
      'footerSocialYoutubeEnabled': footerSocialYoutubeEnabled,
      'footerSocialYoutubeUrl': footerSocialYoutubeUrl,
      'footerSocialZhihuEnabled': footerSocialZhihuEnabled,
      'footerSocialZhihuUrl': footerSocialZhihuUrl,
      'homepage': homepage.map((key, item) => MapEntry(key, item)),
      'icon': icon.toJson(),
      'icpRecordNumber': icpRecordNumber,
      'icpRecordUrl': icpRecordUrl,
      'logo': logo.toJson(),
      'membershipEnabled': membershipEnabled,
      'officialAccountQrCode': officialAccountQrCode?.toJson(),
      'officialAccountQrCodeEnabled': officialAccountQrCodeEnabled,
      'policeRecordNumber': policeRecordNumber,
      'policeRecordUrl': policeRecordUrl,
      'privacyUrl': privacyUrl,
      'seoDescription': seoDescription,
      'seoDescriptionI18n': seoDescriptionI18n.map((key, item) => MapEntry(key, item)),
      'seoTitle': seoTitle,
      'seoTitleI18n': seoTitleI18n.map((key, item) => MapEntry(key, item)),
      'shortName': shortName,
      'shortNameI18n': shortNameI18n.map((key, item) => MapEntry(key, item)),
      'siteName': siteName,
      'siteNameI18n': siteNameI18n.map((key, item) => MapEntry(key, item)),
      'supportUrl': supportUrl,
      'termsUrl': termsUrl,
      'videoChannelQrCode': videoChannelQrCode?.toJson(),
      'videoChannelQrCodeEnabled': videoChannelQrCodeEnabled,
    };
  }
}

class AdminAppSettingsUpdateRequest {
  final String? accentColor;
  final Map<String, dynamic>? adminModules;
  final String? brandColor;
  final MediaResource? communityGroupQrCode;
  final bool? communityGroupQrCodeEnabled;
  final String? customCss;
  final String? description;
  final Map<String, String>? descriptionI18n;
  final String? docsUrl;
  final MediaResource? douyinQrCode;
  final bool? douyinQrCodeEnabled;
  final Map<String, dynamic>? downloads;
  final MediaResource? favicon;
  final bool? footerBrandEnabled;
  final bool? footerCompanyLinksEnabled;
  final String? footerCopyright;
  final Map<String, String>? footerCopyrightI18n;
  final bool? footerLegalEnabled;
  final bool? footerNewsletterEnabled;
  final bool? footerProductLinksEnabled;
  final bool? footerQrCodesEnabled;
  final bool? footerResourceLinksEnabled;
  final bool? footerSocialBilibiliEnabled;
  final String? footerSocialBilibiliUrl;
  final bool? footerSocialDiscordEnabled;
  final String? footerSocialDiscordUrl;
  final bool? footerSocialDouyinEnabled;
  final String? footerSocialDouyinUrl;
  final bool? footerSocialEmailEnabled;
  final String? footerSocialEmailUrl;
  final bool? footerSocialEnabled;
  final bool? footerSocialGithubEnabled;
  final String? footerSocialGithubUrl;
  final bool? footerSocialLinkedinEnabled;
  final String? footerSocialLinkedinUrl;
  final bool? footerSocialTelegramEnabled;
  final String? footerSocialTelegramUrl;
  final bool? footerSocialTwitterEnabled;
  final String? footerSocialTwitterUrl;
  final bool? footerSocialWeiboEnabled;
  final String? footerSocialWeiboUrl;
  final bool? footerSocialXiaohongshuEnabled;
  final String? footerSocialXiaohongshuUrl;
  final bool? footerSocialYoutubeEnabled;
  final String? footerSocialYoutubeUrl;
  final bool? footerSocialZhihuEnabled;
  final String? footerSocialZhihuUrl;
  final Map<String, dynamic>? homepage;
  final MediaResource? icon;
  final String? icpRecordNumber;
  final String? icpRecordUrl;
  final MediaResource? logo;
  final bool? membershipEnabled;
  final MediaResource? officialAccountQrCode;
  final bool? officialAccountQrCodeEnabled;
  final String? policeRecordNumber;
  final String? policeRecordUrl;
  final String? privacyUrl;
  final String? seoDescription;
  final Map<String, String>? seoDescriptionI18n;
  final String? seoTitle;
  final Map<String, String>? seoTitleI18n;
  final String? shortName;
  final Map<String, String>? shortNameI18n;
  final String? siteName;
  final Map<String, String>? siteNameI18n;
  final String? supportUrl;
  final String? termsUrl;
  final MediaResource? videoChannelQrCode;
  final bool? videoChannelQrCodeEnabled;

  AdminAppSettingsUpdateRequest({
    this.accentColor,
    this.adminModules,
    this.brandColor,
    this.communityGroupQrCode,
    this.communityGroupQrCodeEnabled,
    this.customCss,
    this.description,
    this.descriptionI18n,
    this.docsUrl,
    this.douyinQrCode,
    this.douyinQrCodeEnabled,
    this.downloads,
    this.favicon,
    this.footerBrandEnabled,
    this.footerCompanyLinksEnabled,
    this.footerCopyright,
    this.footerCopyrightI18n,
    this.footerLegalEnabled,
    this.footerNewsletterEnabled,
    this.footerProductLinksEnabled,
    this.footerQrCodesEnabled,
    this.footerResourceLinksEnabled,
    this.footerSocialBilibiliEnabled,
    this.footerSocialBilibiliUrl,
    this.footerSocialDiscordEnabled,
    this.footerSocialDiscordUrl,
    this.footerSocialDouyinEnabled,
    this.footerSocialDouyinUrl,
    this.footerSocialEmailEnabled,
    this.footerSocialEmailUrl,
    this.footerSocialEnabled,
    this.footerSocialGithubEnabled,
    this.footerSocialGithubUrl,
    this.footerSocialLinkedinEnabled,
    this.footerSocialLinkedinUrl,
    this.footerSocialTelegramEnabled,
    this.footerSocialTelegramUrl,
    this.footerSocialTwitterEnabled,
    this.footerSocialTwitterUrl,
    this.footerSocialWeiboEnabled,
    this.footerSocialWeiboUrl,
    this.footerSocialXiaohongshuEnabled,
    this.footerSocialXiaohongshuUrl,
    this.footerSocialYoutubeEnabled,
    this.footerSocialYoutubeUrl,
    this.footerSocialZhihuEnabled,
    this.footerSocialZhihuUrl,
    this.homepage,
    this.icon,
    this.icpRecordNumber,
    this.icpRecordUrl,
    this.logo,
    this.membershipEnabled,
    this.officialAccountQrCode,
    this.officialAccountQrCodeEnabled,
    this.policeRecordNumber,
    this.policeRecordUrl,
    this.privacyUrl,
    this.seoDescription,
    this.seoDescriptionI18n,
    this.seoTitle,
    this.seoTitleI18n,
    this.shortName,
    this.shortNameI18n,
    this.siteName,
    this.siteNameI18n,
    this.supportUrl,
    this.termsUrl,
    this.videoChannelQrCode,
    this.videoChannelQrCodeEnabled
  });

  factory AdminAppSettingsUpdateRequest.fromJson(Map<String, dynamic> json) {
    return AdminAppSettingsUpdateRequest(
      accentColor: json['accentColor']?.toString(),
      adminModules: _sdkworkAsMap(json['adminModules']),
      brandColor: json['brandColor']?.toString(),
      communityGroupQrCode: (() {
        final map = _sdkworkAsMap(json['communityGroupQrCode']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      communityGroupQrCodeEnabled: json['communityGroupQrCodeEnabled'] is bool ? json['communityGroupQrCodeEnabled'] : null,
      customCss: json['customCss']?.toString(),
      description: json['description']?.toString(),
      descriptionI18n: (() {
        final map = _sdkworkAsMap(json['descriptionI18n']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      docsUrl: json['docsUrl']?.toString(),
      douyinQrCode: (() {
        final map = _sdkworkAsMap(json['douyinQrCode']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      douyinQrCodeEnabled: json['douyinQrCodeEnabled'] is bool ? json['douyinQrCodeEnabled'] : null,
      downloads: (() {
        final map = _sdkworkAsMap(json['downloads']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      favicon: (() {
        final map = _sdkworkAsMap(json['favicon']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      footerBrandEnabled: json['footerBrandEnabled'] is bool ? json['footerBrandEnabled'] : null,
      footerCompanyLinksEnabled: json['footerCompanyLinksEnabled'] is bool ? json['footerCompanyLinksEnabled'] : null,
      footerCopyright: json['footerCopyright']?.toString(),
      footerCopyrightI18n: (() {
        final map = _sdkworkAsMap(json['footerCopyrightI18n']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      footerLegalEnabled: json['footerLegalEnabled'] is bool ? json['footerLegalEnabled'] : null,
      footerNewsletterEnabled: json['footerNewsletterEnabled'] is bool ? json['footerNewsletterEnabled'] : null,
      footerProductLinksEnabled: json['footerProductLinksEnabled'] is bool ? json['footerProductLinksEnabled'] : null,
      footerQrCodesEnabled: json['footerQrCodesEnabled'] is bool ? json['footerQrCodesEnabled'] : null,
      footerResourceLinksEnabled: json['footerResourceLinksEnabled'] is bool ? json['footerResourceLinksEnabled'] : null,
      footerSocialBilibiliEnabled: json['footerSocialBilibiliEnabled'] is bool ? json['footerSocialBilibiliEnabled'] : null,
      footerSocialBilibiliUrl: json['footerSocialBilibiliUrl']?.toString(),
      footerSocialDiscordEnabled: json['footerSocialDiscordEnabled'] is bool ? json['footerSocialDiscordEnabled'] : null,
      footerSocialDiscordUrl: json['footerSocialDiscordUrl']?.toString(),
      footerSocialDouyinEnabled: json['footerSocialDouyinEnabled'] is bool ? json['footerSocialDouyinEnabled'] : null,
      footerSocialDouyinUrl: json['footerSocialDouyinUrl']?.toString(),
      footerSocialEmailEnabled: json['footerSocialEmailEnabled'] is bool ? json['footerSocialEmailEnabled'] : null,
      footerSocialEmailUrl: json['footerSocialEmailUrl']?.toString(),
      footerSocialEnabled: json['footerSocialEnabled'] is bool ? json['footerSocialEnabled'] : null,
      footerSocialGithubEnabled: json['footerSocialGithubEnabled'] is bool ? json['footerSocialGithubEnabled'] : null,
      footerSocialGithubUrl: json['footerSocialGithubUrl']?.toString(),
      footerSocialLinkedinEnabled: json['footerSocialLinkedinEnabled'] is bool ? json['footerSocialLinkedinEnabled'] : null,
      footerSocialLinkedinUrl: json['footerSocialLinkedinUrl']?.toString(),
      footerSocialTelegramEnabled: json['footerSocialTelegramEnabled'] is bool ? json['footerSocialTelegramEnabled'] : null,
      footerSocialTelegramUrl: json['footerSocialTelegramUrl']?.toString(),
      footerSocialTwitterEnabled: json['footerSocialTwitterEnabled'] is bool ? json['footerSocialTwitterEnabled'] : null,
      footerSocialTwitterUrl: json['footerSocialTwitterUrl']?.toString(),
      footerSocialWeiboEnabled: json['footerSocialWeiboEnabled'] is bool ? json['footerSocialWeiboEnabled'] : null,
      footerSocialWeiboUrl: json['footerSocialWeiboUrl']?.toString(),
      footerSocialXiaohongshuEnabled: json['footerSocialXiaohongshuEnabled'] is bool ? json['footerSocialXiaohongshuEnabled'] : null,
      footerSocialXiaohongshuUrl: json['footerSocialXiaohongshuUrl']?.toString(),
      footerSocialYoutubeEnabled: json['footerSocialYoutubeEnabled'] is bool ? json['footerSocialYoutubeEnabled'] : null,
      footerSocialYoutubeUrl: json['footerSocialYoutubeUrl']?.toString(),
      footerSocialZhihuEnabled: json['footerSocialZhihuEnabled'] is bool ? json['footerSocialZhihuEnabled'] : null,
      footerSocialZhihuUrl: json['footerSocialZhihuUrl']?.toString(),
      homepage: (() {
        final map = _sdkworkAsMap(json['homepage']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      icon: (() {
        final map = _sdkworkAsMap(json['icon']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      icpRecordNumber: json['icpRecordNumber']?.toString(),
      icpRecordUrl: json['icpRecordUrl']?.toString(),
      logo: (() {
        final map = _sdkworkAsMap(json['logo']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      membershipEnabled: json['membershipEnabled'] is bool ? json['membershipEnabled'] : null,
      officialAccountQrCode: (() {
        final map = _sdkworkAsMap(json['officialAccountQrCode']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      officialAccountQrCodeEnabled: json['officialAccountQrCodeEnabled'] is bool ? json['officialAccountQrCodeEnabled'] : null,
      policeRecordNumber: json['policeRecordNumber']?.toString(),
      policeRecordUrl: json['policeRecordUrl']?.toString(),
      privacyUrl: json['privacyUrl']?.toString(),
      seoDescription: json['seoDescription']?.toString(),
      seoDescriptionI18n: (() {
        final map = _sdkworkAsMap(json['seoDescriptionI18n']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      seoTitle: json['seoTitle']?.toString(),
      seoTitleI18n: (() {
        final map = _sdkworkAsMap(json['seoTitleI18n']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      shortName: json['shortName']?.toString(),
      shortNameI18n: (() {
        final map = _sdkworkAsMap(json['shortNameI18n']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      siteName: json['siteName']?.toString(),
      siteNameI18n: (() {
        final map = _sdkworkAsMap(json['siteNameI18n']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      supportUrl: json['supportUrl']?.toString(),
      termsUrl: json['termsUrl']?.toString(),
      videoChannelQrCode: (() {
        final map = _sdkworkAsMap(json['videoChannelQrCode']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      videoChannelQrCodeEnabled: json['videoChannelQrCodeEnabled'] is bool ? json['videoChannelQrCodeEnabled'] : null
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accentColor': accentColor,
      'adminModules': adminModules,
      'brandColor': brandColor,
      'communityGroupQrCode': communityGroupQrCode?.toJson(),
      'communityGroupQrCodeEnabled': communityGroupQrCodeEnabled,
      'customCss': customCss,
      'description': description,
      'descriptionI18n': descriptionI18n?.map((key, item) => MapEntry(key, item)),
      'docsUrl': docsUrl,
      'douyinQrCode': douyinQrCode?.toJson(),
      'douyinQrCodeEnabled': douyinQrCodeEnabled,
      'downloads': downloads?.map((key, item) => MapEntry(key, item)),
      'favicon': favicon?.toJson(),
      'footerBrandEnabled': footerBrandEnabled,
      'footerCompanyLinksEnabled': footerCompanyLinksEnabled,
      'footerCopyright': footerCopyright,
      'footerCopyrightI18n': footerCopyrightI18n?.map((key, item) => MapEntry(key, item)),
      'footerLegalEnabled': footerLegalEnabled,
      'footerNewsletterEnabled': footerNewsletterEnabled,
      'footerProductLinksEnabled': footerProductLinksEnabled,
      'footerQrCodesEnabled': footerQrCodesEnabled,
      'footerResourceLinksEnabled': footerResourceLinksEnabled,
      'footerSocialBilibiliEnabled': footerSocialBilibiliEnabled,
      'footerSocialBilibiliUrl': footerSocialBilibiliUrl,
      'footerSocialDiscordEnabled': footerSocialDiscordEnabled,
      'footerSocialDiscordUrl': footerSocialDiscordUrl,
      'footerSocialDouyinEnabled': footerSocialDouyinEnabled,
      'footerSocialDouyinUrl': footerSocialDouyinUrl,
      'footerSocialEmailEnabled': footerSocialEmailEnabled,
      'footerSocialEmailUrl': footerSocialEmailUrl,
      'footerSocialEnabled': footerSocialEnabled,
      'footerSocialGithubEnabled': footerSocialGithubEnabled,
      'footerSocialGithubUrl': footerSocialGithubUrl,
      'footerSocialLinkedinEnabled': footerSocialLinkedinEnabled,
      'footerSocialLinkedinUrl': footerSocialLinkedinUrl,
      'footerSocialTelegramEnabled': footerSocialTelegramEnabled,
      'footerSocialTelegramUrl': footerSocialTelegramUrl,
      'footerSocialTwitterEnabled': footerSocialTwitterEnabled,
      'footerSocialTwitterUrl': footerSocialTwitterUrl,
      'footerSocialWeiboEnabled': footerSocialWeiboEnabled,
      'footerSocialWeiboUrl': footerSocialWeiboUrl,
      'footerSocialXiaohongshuEnabled': footerSocialXiaohongshuEnabled,
      'footerSocialXiaohongshuUrl': footerSocialXiaohongshuUrl,
      'footerSocialYoutubeEnabled': footerSocialYoutubeEnabled,
      'footerSocialYoutubeUrl': footerSocialYoutubeUrl,
      'footerSocialZhihuEnabled': footerSocialZhihuEnabled,
      'footerSocialZhihuUrl': footerSocialZhihuUrl,
      'homepage': homepage?.map((key, item) => MapEntry(key, item)),
      'icon': icon?.toJson(),
      'icpRecordNumber': icpRecordNumber,
      'icpRecordUrl': icpRecordUrl,
      'logo': logo?.toJson(),
      'membershipEnabled': membershipEnabled,
      'officialAccountQrCode': officialAccountQrCode?.toJson(),
      'officialAccountQrCodeEnabled': officialAccountQrCodeEnabled,
      'policeRecordNumber': policeRecordNumber,
      'policeRecordUrl': policeRecordUrl,
      'privacyUrl': privacyUrl,
      'seoDescription': seoDescription,
      'seoDescriptionI18n': seoDescriptionI18n?.map((key, item) => MapEntry(key, item)),
      'seoTitle': seoTitle,
      'seoTitleI18n': seoTitleI18n?.map((key, item) => MapEntry(key, item)),
      'shortName': shortName,
      'shortNameI18n': shortNameI18n?.map((key, item) => MapEntry(key, item)),
      'siteName': siteName,
      'siteNameI18n': siteNameI18n?.map((key, item) => MapEntry(key, item)),
      'supportUrl': supportUrl,
      'termsUrl': termsUrl,
      'videoChannelQrCode': videoChannelQrCode?.toJson(),
      'videoChannelQrCodeEnabled': videoChannelQrCodeEnabled,
    };
  }
}

class AdminAuthInviteCodePolicy {
  final bool loginRequired;
  final bool registerRequired;

  AdminAuthInviteCodePolicy({
    required this.loginRequired,
    required this.registerRequired
  });

  factory AdminAuthInviteCodePolicy.fromJson(Map<String, dynamic> json) {
    return AdminAuthInviteCodePolicy(
      loginRequired: (() {
        final value = json['loginRequired'];
        if (value is! bool) {
          throw FormatException('AdminAuthInviteCodePolicy.loginRequired is required');
        }
        return value;
      })(),
      registerRequired: (() {
        final value = json['registerRequired'];
        if (value is! bool) {
          throw FormatException('AdminAuthInviteCodePolicy.registerRequired is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'loginRequired': loginRequired,
      'registerRequired': registerRequired,
    };
  }
}

class AdminAuthInviteCodePolicyUpdateRequest {
  final bool? loginRequired;
  final bool? registerRequired;

  AdminAuthInviteCodePolicyUpdateRequest({
    this.loginRequired,
    this.registerRequired
  });

  factory AdminAuthInviteCodePolicyUpdateRequest.fromJson(Map<String, dynamic> json) {
    return AdminAuthInviteCodePolicyUpdateRequest(
      loginRequired: json['loginRequired'] is bool ? json['loginRequired'] : null,
      registerRequired: json['registerRequired'] is bool ? json['registerRequired'] : null
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'loginRequired': loginRequired,
      'registerRequired': registerRequired,
    };
  }
}

class AdminAuthSettingsResponse {
  final Map<String, dynamic> accountScopePolicy;
  final AdminAuthInviteCodePolicy inviteCodePolicy;
  final String leftRailMode;
  final List<String> loginMethods;
  final bool oauthLoginEnabled;
  final List<String> oauthProviders;
  final String oauthRegion;
  final bool qrLoginEnabled;
  final String qrLoginType;
  final List<String> recoveryMethods;
  final List<String> registerMethods;
  final int sessionTtlDays;
  final int sessionTtlDaysMax;
  final Map<String, dynamic> verificationPolicy;
  final Map<String, dynamic> wechat;

  AdminAuthSettingsResponse({
    required this.accountScopePolicy,
    required this.inviteCodePolicy,
    required this.leftRailMode,
    required this.loginMethods,
    required this.oauthLoginEnabled,
    required this.oauthProviders,
    required this.oauthRegion,
    required this.qrLoginEnabled,
    required this.qrLoginType,
    required this.recoveryMethods,
    required this.registerMethods,
    required this.sessionTtlDays,
    required this.sessionTtlDaysMax,
    required this.verificationPolicy,
    required this.wechat
  });

  factory AdminAuthSettingsResponse.fromJson(Map<String, dynamic> json) {
    return AdminAuthSettingsResponse(
      accountScopePolicy: (() {
        final map = _sdkworkAsMap(json['accountScopePolicy']);
        if (map == null) {
          throw FormatException('AdminAuthSettingsResponse.accountScopePolicy is required');
        }
        return map;
      })(),
      inviteCodePolicy: (() {
        final map = _sdkworkAsMap(json['inviteCodePolicy']);
        if (map == null) {
          throw FormatException('AdminAuthSettingsResponse.inviteCodePolicy is required');
        }
        return AdminAuthInviteCodePolicy.fromJson(map);
      })(),
      leftRailMode: (() {
        final value = json['leftRailMode']?.toString();
        if (value == null) {
          throw FormatException('AdminAuthSettingsResponse.leftRailMode is required');
        }
        return value;
      })(),
      loginMethods: (() {
        final list = _sdkworkAsList(json['loginMethods']);
        if (list == null) {
          throw FormatException('AdminAuthSettingsResponse.loginMethods is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      oauthLoginEnabled: (() {
        final value = json['oauthLoginEnabled'];
        if (value is! bool) {
          throw FormatException('AdminAuthSettingsResponse.oauthLoginEnabled is required');
        }
        return value;
      })(),
      oauthProviders: (() {
        final list = _sdkworkAsList(json['oauthProviders']);
        if (list == null) {
          throw FormatException('AdminAuthSettingsResponse.oauthProviders is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      oauthRegion: (() {
        final value = json['oauthRegion']?.toString();
        if (value == null) {
          throw FormatException('AdminAuthSettingsResponse.oauthRegion is required');
        }
        return value;
      })(),
      qrLoginEnabled: (() {
        final value = json['qrLoginEnabled'];
        if (value is! bool) {
          throw FormatException('AdminAuthSettingsResponse.qrLoginEnabled is required');
        }
        return value;
      })(),
      qrLoginType: (() {
        final value = json['qrLoginType']?.toString();
        if (value == null) {
          throw FormatException('AdminAuthSettingsResponse.qrLoginType is required');
        }
        return value;
      })(),
      recoveryMethods: (() {
        final list = _sdkworkAsList(json['recoveryMethods']);
        if (list == null) {
          throw FormatException('AdminAuthSettingsResponse.recoveryMethods is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      registerMethods: (() {
        final list = _sdkworkAsList(json['registerMethods']);
        if (list == null) {
          throw FormatException('AdminAuthSettingsResponse.registerMethods is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      sessionTtlDays: (() {
        final value = json['sessionTtlDays'];
        if (value is! int) {
          throw FormatException('AdminAuthSettingsResponse.sessionTtlDays is required');
        }
        return value;
      })(),
      sessionTtlDaysMax: (() {
        final value = json['sessionTtlDaysMax'];
        if (value is! int) {
          throw FormatException('AdminAuthSettingsResponse.sessionTtlDaysMax is required');
        }
        return value;
      })(),
      verificationPolicy: (() {
        final map = _sdkworkAsMap(json['verificationPolicy']);
        if (map == null) {
          throw FormatException('AdminAuthSettingsResponse.verificationPolicy is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      wechat: (() {
        final map = _sdkworkAsMap(json['wechat']);
        if (map == null) {
          throw FormatException('AdminAuthSettingsResponse.wechat is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accountScopePolicy': accountScopePolicy,
      'inviteCodePolicy': inviteCodePolicy.toJson(),
      'leftRailMode': leftRailMode,
      'loginMethods': loginMethods.map((item) => item).toList(),
      'oauthLoginEnabled': oauthLoginEnabled,
      'oauthProviders': oauthProviders.map((item) => item).toList(),
      'oauthRegion': oauthRegion,
      'qrLoginEnabled': qrLoginEnabled,
      'qrLoginType': qrLoginType,
      'recoveryMethods': recoveryMethods.map((item) => item).toList(),
      'registerMethods': registerMethods.map((item) => item).toList(),
      'sessionTtlDays': sessionTtlDays,
      'sessionTtlDaysMax': sessionTtlDaysMax,
      'verificationPolicy': verificationPolicy.map((key, item) => MapEntry(key, item)),
      'wechat': wechat.map((key, item) => MapEntry(key, item)),
    };
  }
}

class AdminAuthSettingsUpdateRequest {
  final Map<String, dynamic>? accountScopePolicy;
  final AdminAuthInviteCodePolicyUpdateRequest? inviteCodePolicy;
  final String? leftRailMode;
  final List<String>? loginMethods;
  final bool? oauthLoginEnabled;
  final List<String>? oauthProviders;
  final String? oauthRegion;
  final bool? qrLoginEnabled;
  final String? qrLoginType;
  final List<String>? recoveryMethods;
  final List<String>? registerMethods;
  final int? sessionTtlDays;
  final Map<String, dynamic>? verificationPolicy;
  final Map<String, dynamic>? wechat;

  AdminAuthSettingsUpdateRequest({
    this.accountScopePolicy,
    this.inviteCodePolicy,
    this.leftRailMode,
    this.loginMethods,
    this.oauthLoginEnabled,
    this.oauthProviders,
    this.oauthRegion,
    this.qrLoginEnabled,
    this.qrLoginType,
    this.recoveryMethods,
    this.registerMethods,
    this.sessionTtlDays,
    this.verificationPolicy,
    this.wechat
  });

  factory AdminAuthSettingsUpdateRequest.fromJson(Map<String, dynamic> json) {
    return AdminAuthSettingsUpdateRequest(
      accountScopePolicy: _sdkworkAsMap(json['accountScopePolicy']),
      inviteCodePolicy: (() {
        final map = _sdkworkAsMap(json['inviteCodePolicy']);
        return map == null ? null : AdminAuthInviteCodePolicyUpdateRequest.fromJson(map);
      })(),
      leftRailMode: json['leftRailMode']?.toString(),
      loginMethods: (() {
        final list = _sdkworkAsList(json['loginMethods']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      oauthLoginEnabled: json['oauthLoginEnabled'] is bool ? json['oauthLoginEnabled'] : null,
      oauthProviders: (() {
        final list = _sdkworkAsList(json['oauthProviders']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      oauthRegion: json['oauthRegion']?.toString(),
      qrLoginEnabled: json['qrLoginEnabled'] is bool ? json['qrLoginEnabled'] : null,
      qrLoginType: json['qrLoginType']?.toString(),
      recoveryMethods: (() {
        final list = _sdkworkAsList(json['recoveryMethods']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      registerMethods: (() {
        final list = _sdkworkAsList(json['registerMethods']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      sessionTtlDays: json['sessionTtlDays'] is int ? json['sessionTtlDays'] : null,
      verificationPolicy: (() {
        final map = _sdkworkAsMap(json['verificationPolicy']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      wechat: (() {
        final map = _sdkworkAsMap(json['wechat']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accountScopePolicy': accountScopePolicy,
      'inviteCodePolicy': inviteCodePolicy?.toJson(),
      'leftRailMode': leftRailMode,
      'loginMethods': loginMethods?.map((item) => item).toList(),
      'oauthLoginEnabled': oauthLoginEnabled,
      'oauthProviders': oauthProviders?.map((item) => item).toList(),
      'oauthRegion': oauthRegion,
      'qrLoginEnabled': qrLoginEnabled,
      'qrLoginType': qrLoginType,
      'recoveryMethods': recoveryMethods?.map((item) => item).toList(),
      'registerMethods': registerMethods?.map((item) => item).toList(),
      'sessionTtlDays': sessionTtlDays,
      'verificationPolicy': verificationPolicy?.map((key, item) => MapEntry(key, item)),
      'wechat': wechat?.map((key, item) => MapEntry(key, item)),
    };
  }
}

class AdminDashboardOverview {
  final String activeUsers;
  final List<AdminDashboardPieChartItem> modelDistribution;
  final List<AdminDashboardPieChartItem> multimodal;
  final List<AdminDashboardRecentUsageItem> recentUsage;
  final List<AdminDashboardTrafficItem> traffic;
  final List<AdminDashboardPieChartItem> userConsumption;

  AdminDashboardOverview({
    required this.activeUsers,
    required this.modelDistribution,
    required this.multimodal,
    required this.recentUsage,
    required this.traffic,
    required this.userConsumption
  });

  factory AdminDashboardOverview.fromJson(Map<String, dynamic> json) {
    return AdminDashboardOverview(
      activeUsers: (() {
        final value = json['activeUsers']?.toString();
        if (value == null) {
          throw FormatException('AdminDashboardOverview.activeUsers is required');
        }
        return value;
      })(),
      modelDistribution: (() {
        final list = _sdkworkAsList(json['modelDistribution']);
        if (list == null) {
          throw FormatException('AdminDashboardOverview.modelDistribution is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminDashboardPieChartItem.fromJson(map);
      })())
            .whereType<AdminDashboardPieChartItem>()
            .toList();
      })(),
      multimodal: (() {
        final list = _sdkworkAsList(json['multimodal']);
        if (list == null) {
          throw FormatException('AdminDashboardOverview.multimodal is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminDashboardPieChartItem.fromJson(map);
      })())
            .whereType<AdminDashboardPieChartItem>()
            .toList();
      })(),
      recentUsage: (() {
        final list = _sdkworkAsList(json['recentUsage']);
        if (list == null) {
          throw FormatException('AdminDashboardOverview.recentUsage is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminDashboardRecentUsageItem.fromJson(map);
      })())
            .whereType<AdminDashboardRecentUsageItem>()
            .toList();
      })(),
      traffic: (() {
        final list = _sdkworkAsList(json['traffic']);
        if (list == null) {
          throw FormatException('AdminDashboardOverview.traffic is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminDashboardTrafficItem.fromJson(map);
      })())
            .whereType<AdminDashboardTrafficItem>()
            .toList();
      })(),
      userConsumption: (() {
        final list = _sdkworkAsList(json['userConsumption']);
        if (list == null) {
          throw FormatException('AdminDashboardOverview.userConsumption is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminDashboardPieChartItem.fromJson(map);
      })())
            .whereType<AdminDashboardPieChartItem>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'activeUsers': activeUsers,
      'modelDistribution': modelDistribution.map((item) => item.toJson()).toList(),
      'multimodal': multimodal.map((item) => item.toJson()).toList(),
      'recentUsage': recentUsage.map((item) => item.toJson()).toList(),
      'traffic': traffic.map((item) => item.toJson()).toList(),
      'userConsumption': userConsumption.map((item) => item.toJson()).toList(),
    };
  }
}

class AdminDashboardPieChartItem {
  final String color;
  final String name;
  final double value;

  AdminDashboardPieChartItem({
    required this.color,
    required this.name,
    required this.value
  });

  factory AdminDashboardPieChartItem.fromJson(Map<String, dynamic> json) {
    return AdminDashboardPieChartItem(
      color: (() {
        final value = json['color']?.toString();
        if (value == null) {
          throw FormatException('AdminDashboardPieChartItem.color is required');
        }
        return value;
      })(),
      name: (() {
        final value = json['name']?.toString();
        if (value == null) {
          throw FormatException('AdminDashboardPieChartItem.name is required');
        }
        return value;
      })(),
      value: (() {
        final value = json['value'];
        if (value is! num) {
          throw FormatException('AdminDashboardPieChartItem.value is required');
        }
        return value.toDouble();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'color': color,
      'name': name,
      'value': value,
    };
  }
}

class AdminDashboardRecentUsageItem {
  final String billingMode;
  final String cost;
  final String id;
  final bool isApiUser;
  final String model;
  final String status;
  final String time;
  final String type;
  final double? usageCount;
  final double? usageIn;
  final double? usageOut;
  final String user;

  AdminDashboardRecentUsageItem({
    required this.billingMode,
    required this.cost,
    required this.id,
    required this.isApiUser,
    required this.model,
    required this.status,
    required this.time,
    required this.type,
    this.usageCount,
    this.usageIn,
    this.usageOut,
    required this.user
  });

  factory AdminDashboardRecentUsageItem.fromJson(Map<String, dynamic> json) {
    return AdminDashboardRecentUsageItem(
      billingMode: (() {
        final value = json['billingMode']?.toString();
        if (value == null) {
          throw FormatException('AdminDashboardRecentUsageItem.billingMode is required');
        }
        return value;
      })(),
      cost: (() {
        final value = json['cost']?.toString();
        if (value == null) {
          throw FormatException('AdminDashboardRecentUsageItem.cost is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('AdminDashboardRecentUsageItem.id is required');
        }
        return value;
      })(),
      isApiUser: (() {
        final value = json['isApiUser'];
        if (value is! bool) {
          throw FormatException('AdminDashboardRecentUsageItem.isApiUser is required');
        }
        return value;
      })(),
      model: (() {
        final value = json['model']?.toString();
        if (value == null) {
          throw FormatException('AdminDashboardRecentUsageItem.model is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('AdminDashboardRecentUsageItem.status is required');
        }
        return value;
      })(),
      time: (() {
        final value = json['time']?.toString();
        if (value == null) {
          throw FormatException('AdminDashboardRecentUsageItem.time is required');
        }
        return value;
      })(),
      type: (() {
        final value = json['type']?.toString();
        if (value == null) {
          throw FormatException('AdminDashboardRecentUsageItem.type is required');
        }
        return value;
      })(),
      usageCount: json['usageCount'] is num ? json['usageCount'].toDouble() : null,
      usageIn: json['usageIn'] is num ? json['usageIn'].toDouble() : null,
      usageOut: json['usageOut'] is num ? json['usageOut'].toDouble() : null,
      user: (() {
        final value = json['user']?.toString();
        if (value == null) {
          throw FormatException('AdminDashboardRecentUsageItem.user is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'billingMode': billingMode,
      'cost': cost,
      'id': id,
      'isApiUser': isApiUser,
      'model': model,
      'status': status,
      'time': time,
      'type': type,
      'usageCount': usageCount,
      'usageIn': usageIn,
      'usageOut': usageOut,
      'user': user,
    };
  }
}

class AdminDashboardTrafficItem {
  final double cost;
  final double requests;
  final String time;
  final double tokens;

  AdminDashboardTrafficItem({
    required this.cost,
    required this.requests,
    required this.time,
    required this.tokens
  });

  factory AdminDashboardTrafficItem.fromJson(Map<String, dynamic> json) {
    return AdminDashboardTrafficItem(
      cost: (() {
        final value = json['cost'];
        if (value is! num) {
          throw FormatException('AdminDashboardTrafficItem.cost is required');
        }
        return value.toDouble();
      })(),
      requests: (() {
        final value = json['requests'];
        if (value is! num) {
          throw FormatException('AdminDashboardTrafficItem.requests is required');
        }
        return value.toDouble();
      })(),
      time: (() {
        final value = json['time']?.toString();
        if (value == null) {
          throw FormatException('AdminDashboardTrafficItem.time is required');
        }
        return value;
      })(),
      tokens: (() {
        final value = json['tokens'];
        if (value is! num) {
          throw FormatException('AdminDashboardTrafficItem.tokens is required');
        }
        return value.toDouble();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'cost': cost,
      'requests': requests,
      'time': time,
      'tokens': tokens,
    };
  }
}

class AdminDefaultRegionItem {
  final String catalogKey;
  final String? createdAt;
  final String currencyCode;
  final String defaultRegionCode;
  final String? description;
  final String? effectiveFrom;
  final String? effectiveTo;
  final String id;
  final String productCode;
  final String? providerCode;
  final String? resourceCode;
  final String status;
  final String? updatedAt;
  final String vendorCode;
  final String version;

  AdminDefaultRegionItem({
    required this.catalogKey,
    this.createdAt,
    required this.currencyCode,
    required this.defaultRegionCode,
    this.description,
    this.effectiveFrom,
    this.effectiveTo,
    required this.id,
    required this.productCode,
    this.providerCode,
    this.resourceCode,
    required this.status,
    this.updatedAt,
    required this.vendorCode,
    required this.version
  });

  factory AdminDefaultRegionItem.fromJson(Map<String, dynamic> json) {
    return AdminDefaultRegionItem(
      catalogKey: (() {
        final value = json['catalogKey']?.toString();
        if (value == null) {
          throw FormatException('AdminDefaultRegionItem.catalogKey is required');
        }
        return value;
      })(),
      createdAt: json['createdAt']?.toString(),
      currencyCode: (() {
        final value = json['currencyCode']?.toString();
        if (value == null) {
          throw FormatException('AdminDefaultRegionItem.currencyCode is required');
        }
        return value;
      })(),
      defaultRegionCode: (() {
        final value = json['defaultRegionCode']?.toString();
        if (value == null) {
          throw FormatException('AdminDefaultRegionItem.defaultRegionCode is required');
        }
        return value;
      })(),
      description: json['description']?.toString(),
      effectiveFrom: json['effectiveFrom']?.toString(),
      effectiveTo: json['effectiveTo']?.toString(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('AdminDefaultRegionItem.id is required');
        }
        return value;
      })(),
      productCode: (() {
        final value = json['productCode']?.toString();
        if (value == null) {
          throw FormatException('AdminDefaultRegionItem.productCode is required');
        }
        return value;
      })(),
      providerCode: json['providerCode']?.toString(),
      resourceCode: json['resourceCode']?.toString(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('AdminDefaultRegionItem.status is required');
        }
        return value;
      })(),
      updatedAt: json['updatedAt']?.toString(),
      vendorCode: (() {
        final value = json['vendorCode']?.toString();
        if (value == null) {
          throw FormatException('AdminDefaultRegionItem.vendorCode is required');
        }
        return value;
      })(),
      version: (() {
        final value = json['version']?.toString();
        if (value == null) {
          throw FormatException('AdminDefaultRegionItem.version is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'catalogKey': catalogKey,
      'createdAt': createdAt,
      'currencyCode': currencyCode,
      'defaultRegionCode': defaultRegionCode,
      'description': description,
      'effectiveFrom': effectiveFrom,
      'effectiveTo': effectiveTo,
      'id': id,
      'productCode': productCode,
      'providerCode': providerCode,
      'resourceCode': resourceCode,
      'status': status,
      'updatedAt': updatedAt,
      'vendorCode': vendorCode,
      'version': version,
    };
  }
}

class AdminDefaultRegionListResponse {
  final List<AdminDefaultRegionItem> items;
  final PageInfo pageInfo;

  AdminDefaultRegionListResponse({
    required this.items,
    required this.pageInfo
  });

  factory AdminDefaultRegionListResponse.fromJson(Map<String, dynamic> json) {
    return AdminDefaultRegionListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AdminDefaultRegionListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminDefaultRegionItem.fromJson(map);
      })())
            .whereType<AdminDefaultRegionItem>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('AdminDefaultRegionListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class AdminExchangeRule {
  final String id;
  final String rate;
  final String sourceAssetType;
  final String status;
  final String targetAssetType;

  AdminExchangeRule({
    required this.id,
    required this.rate,
    required this.sourceAssetType,
    required this.status,
    required this.targetAssetType
  });

  factory AdminExchangeRule.fromJson(Map<String, dynamic> json) {
    return AdminExchangeRule(
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('AdminExchangeRule.id is required');
        }
        return value;
      })(),
      rate: (() {
        final value = json['rate']?.toString();
        if (value == null) {
          throw FormatException('AdminExchangeRule.rate is required');
        }
        return value;
      })(),
      sourceAssetType: (() {
        final value = json['sourceAssetType']?.toString();
        if (value == null) {
          throw FormatException('AdminExchangeRule.sourceAssetType is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('AdminExchangeRule.status is required');
        }
        return value;
      })(),
      targetAssetType: (() {
        final value = json['targetAssetType']?.toString();
        if (value == null) {
          throw FormatException('AdminExchangeRule.targetAssetType is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'id': id,
      'rate': rate,
      'sourceAssetType': sourceAssetType,
      'status': status,
      'targetAssetType': targetAssetType,
    };
  }
}

class AdminExchangeRuleListResponse {
  final List<AdminExchangeRule> items;
  final PageInfo pageInfo;

  AdminExchangeRuleListResponse({
    required this.items,
    required this.pageInfo
  });

  factory AdminExchangeRuleListResponse.fromJson(Map<String, dynamic> json) {
    return AdminExchangeRuleListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AdminExchangeRuleListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminExchangeRule.fromJson(map);
      })())
            .whereType<AdminExchangeRule>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('AdminExchangeRuleListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class AdminFirewallRuleCreateRequest {
  final String reason;
  final String type;
  final String value;

  AdminFirewallRuleCreateRequest({
    required this.reason,
    required this.type,
    required this.value
  });

  factory AdminFirewallRuleCreateRequest.fromJson(Map<String, dynamic> json) {
    return AdminFirewallRuleCreateRequest(
      reason: (() {
        final value = json['reason']?.toString();
        if (value == null) {
          throw FormatException('AdminFirewallRuleCreateRequest.reason is required');
        }
        return value;
      })(),
      type: (() {
        final value = json['type']?.toString();
        if (value == null) {
          throw FormatException('AdminFirewallRuleCreateRequest.type is required');
        }
        return value;
      })(),
      value: (() {
        final value = json['value']?.toString();
        if (value == null) {
          throw FormatException('AdminFirewallRuleCreateRequest.value is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'reason': reason,
      'type': type,
      'value': value,
    };
  }
}

class AdminIpLimitCreateRequest {
  final String blockDuration;
  final double rpm;
  final double rps;
  final String ruleName;
  final String targetIp;

  AdminIpLimitCreateRequest({
    required this.blockDuration,
    required this.rpm,
    required this.rps,
    required this.ruleName,
    required this.targetIp
  });

  factory AdminIpLimitCreateRequest.fromJson(Map<String, dynamic> json) {
    return AdminIpLimitCreateRequest(
      blockDuration: (() {
        final value = json['blockDuration']?.toString();
        if (value == null) {
          throw FormatException('AdminIpLimitCreateRequest.blockDuration is required');
        }
        return value;
      })(),
      rpm: (() {
        final value = json['rpm'];
        if (value is! num) {
          throw FormatException('AdminIpLimitCreateRequest.rpm is required');
        }
        return value.toDouble();
      })(),
      rps: (() {
        final value = json['rps'];
        if (value is! num) {
          throw FormatException('AdminIpLimitCreateRequest.rps is required');
        }
        return value.toDouble();
      })(),
      ruleName: (() {
        final value = json['ruleName']?.toString();
        if (value == null) {
          throw FormatException('AdminIpLimitCreateRequest.ruleName is required');
        }
        return value;
      })(),
      targetIp: (() {
        final value = json['targetIp']?.toString();
        if (value == null) {
          throw FormatException('AdminIpLimitCreateRequest.targetIp is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'blockDuration': blockDuration,
      'rpm': rpm,
      'rps': rps,
      'ruleName': ruleName,
      'targetIp': targetIp,
    };
  }
}

class AdminModelLimitCreateRequest {
  final String accountGroup;
  final String model;
  final double rpm;
  final String tpm;

  AdminModelLimitCreateRequest({
    required this.accountGroup,
    required this.model,
    required this.rpm,
    required this.tpm
  });

  factory AdminModelLimitCreateRequest.fromJson(Map<String, dynamic> json) {
    return AdminModelLimitCreateRequest(
      accountGroup: (() {
        final value = json['accountGroup']?.toString();
        if (value == null) {
          throw FormatException('AdminModelLimitCreateRequest.accountGroup is required');
        }
        return value;
      })(),
      model: (() {
        final value = json['model']?.toString();
        if (value == null) {
          throw FormatException('AdminModelLimitCreateRequest.model is required');
        }
        return value;
      })(),
      rpm: (() {
        final value = json['rpm'];
        if (value is! num) {
          throw FormatException('AdminModelLimitCreateRequest.rpm is required');
        }
        return value.toDouble();
      })(),
      tpm: (() {
        final value = json['tpm']?.toString();
        if (value == null) {
          throw FormatException('AdminModelLimitCreateRequest.tpm is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accountGroup': accountGroup,
      'model': model,
      'rpm': rpm,
      'tpm': tpm,
    };
  }
}

class AdminOfficialRateAnchor {
  final String catalogKey;
  final String currencyCode;
  final String? effectiveFrom;
  final String? effectiveTo;
  final String meterCode;
  final String meterDisplayName;
  final String operationCode;
  final String productCode;
  final String providerCode;
  final String rateCode;
  final String regionCode;
  final String resourceCode;
  final String resourceType;
  final String unitCode;
  final String unitPrice;
  final String unitSize;
  final String vendorCode;

  AdminOfficialRateAnchor({
    required this.catalogKey,
    required this.currencyCode,
    this.effectiveFrom,
    this.effectiveTo,
    required this.meterCode,
    required this.meterDisplayName,
    required this.operationCode,
    required this.productCode,
    required this.providerCode,
    required this.rateCode,
    required this.regionCode,
    required this.resourceCode,
    required this.resourceType,
    required this.unitCode,
    required this.unitPrice,
    required this.unitSize,
    required this.vendorCode
  });

  factory AdminOfficialRateAnchor.fromJson(Map<String, dynamic> json) {
    return AdminOfficialRateAnchor(
      catalogKey: (() {
        final value = json['catalogKey']?.toString();
        if (value == null) {
          throw FormatException('AdminOfficialRateAnchor.catalogKey is required');
        }
        return value;
      })(),
      currencyCode: (() {
        final value = json['currencyCode']?.toString();
        if (value == null) {
          throw FormatException('AdminOfficialRateAnchor.currencyCode is required');
        }
        return value;
      })(),
      effectiveFrom: json['effectiveFrom']?.toString(),
      effectiveTo: json['effectiveTo']?.toString(),
      meterCode: (() {
        final value = json['meterCode']?.toString();
        if (value == null) {
          throw FormatException('AdminOfficialRateAnchor.meterCode is required');
        }
        return value;
      })(),
      meterDisplayName: (() {
        final value = json['meterDisplayName']?.toString();
        if (value == null) {
          throw FormatException('AdminOfficialRateAnchor.meterDisplayName is required');
        }
        return value;
      })(),
      operationCode: (() {
        final value = json['operationCode']?.toString();
        if (value == null) {
          throw FormatException('AdminOfficialRateAnchor.operationCode is required');
        }
        return value;
      })(),
      productCode: (() {
        final value = json['productCode']?.toString();
        if (value == null) {
          throw FormatException('AdminOfficialRateAnchor.productCode is required');
        }
        return value;
      })(),
      providerCode: (() {
        final value = json['providerCode']?.toString();
        if (value == null) {
          throw FormatException('AdminOfficialRateAnchor.providerCode is required');
        }
        return value;
      })(),
      rateCode: (() {
        final value = json['rateCode']?.toString();
        if (value == null) {
          throw FormatException('AdminOfficialRateAnchor.rateCode is required');
        }
        return value;
      })(),
      regionCode: (() {
        final value = json['regionCode']?.toString();
        if (value == null) {
          throw FormatException('AdminOfficialRateAnchor.regionCode is required');
        }
        return value;
      })(),
      resourceCode: (() {
        final value = json['resourceCode']?.toString();
        if (value == null) {
          throw FormatException('AdminOfficialRateAnchor.resourceCode is required');
        }
        return value;
      })(),
      resourceType: (() {
        final value = json['resourceType']?.toString();
        if (value == null) {
          throw FormatException('AdminOfficialRateAnchor.resourceType is required');
        }
        return value;
      })(),
      unitCode: (() {
        final value = json['unitCode']?.toString();
        if (value == null) {
          throw FormatException('AdminOfficialRateAnchor.unitCode is required');
        }
        return value;
      })(),
      unitPrice: (() {
        final value = json['unitPrice']?.toString();
        if (value == null) {
          throw FormatException('AdminOfficialRateAnchor.unitPrice is required');
        }
        return value;
      })(),
      unitSize: (() {
        final value = json['unitSize']?.toString();
        if (value == null) {
          throw FormatException('AdminOfficialRateAnchor.unitSize is required');
        }
        return value;
      })(),
      vendorCode: (() {
        final value = json['vendorCode']?.toString();
        if (value == null) {
          throw FormatException('AdminOfficialRateAnchor.vendorCode is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'catalogKey': catalogKey,
      'currencyCode': currencyCode,
      'effectiveFrom': effectiveFrom,
      'effectiveTo': effectiveTo,
      'meterCode': meterCode,
      'meterDisplayName': meterDisplayName,
      'operationCode': operationCode,
      'productCode': productCode,
      'providerCode': providerCode,
      'rateCode': rateCode,
      'regionCode': regionCode,
      'resourceCode': resourceCode,
      'resourceType': resourceType,
      'unitCode': unitCode,
      'unitPrice': unitPrice,
      'unitSize': unitSize,
      'vendorCode': vendorCode,
    };
  }
}

class AdminPriceSettingResolution {
  final String currencyCode;
  final AdminOfficialRateAnchor official;
  final String pricingPlanCode;
  final String pricingPlanId;
  final String regionCode;
  final bool regionFallback;
  final String resolvedUnitPrice;
  final AdminPricingRule? rule;
  final String source;

  AdminPriceSettingResolution({
    required this.currencyCode,
    required this.official,
    required this.pricingPlanCode,
    required this.pricingPlanId,
    required this.regionCode,
    required this.regionFallback,
    required this.resolvedUnitPrice,
    this.rule,
    required this.source
  });

  factory AdminPriceSettingResolution.fromJson(Map<String, dynamic> json) {
    return AdminPriceSettingResolution(
      currencyCode: (() {
        final value = json['currencyCode']?.toString();
        if (value == null) {
          throw FormatException('AdminPriceSettingResolution.currencyCode is required');
        }
        return value;
      })(),
      official: (() {
        final map = _sdkworkAsMap(json['official']);
        if (map == null) {
          throw FormatException('AdminPriceSettingResolution.official is required');
        }
        return AdminOfficialRateAnchor.fromJson(map);
      })(),
      pricingPlanCode: (() {
        final value = json['pricingPlanCode']?.toString();
        if (value == null) {
          throw FormatException('AdminPriceSettingResolution.pricingPlanCode is required');
        }
        return value;
      })(),
      pricingPlanId: (() {
        final value = json['pricingPlanId']?.toString();
        if (value == null) {
          throw FormatException('AdminPriceSettingResolution.pricingPlanId is required');
        }
        return value;
      })(),
      regionCode: (() {
        final value = json['regionCode']?.toString();
        if (value == null) {
          throw FormatException('AdminPriceSettingResolution.regionCode is required');
        }
        return value;
      })(),
      regionFallback: (() {
        final value = json['regionFallback'];
        if (value is! bool) {
          throw FormatException('AdminPriceSettingResolution.regionFallback is required');
        }
        return value;
      })(),
      resolvedUnitPrice: (() {
        final value = json['resolvedUnitPrice']?.toString();
        if (value == null) {
          throw FormatException('AdminPriceSettingResolution.resolvedUnitPrice is required');
        }
        return value;
      })(),
      rule: (() {
        final map = _sdkworkAsMap(json['rule']);
        return map == null ? null : AdminPricingRule.fromJson(map);
      })(),
      source: (() {
        final value = json['source']?.toString();
        if (value == null) {
          throw FormatException('AdminPriceSettingResolution.source is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'currencyCode': currencyCode,
      'official': official.toJson(),
      'pricingPlanCode': pricingPlanCode,
      'pricingPlanId': pricingPlanId,
      'regionCode': regionCode,
      'regionFallback': regionFallback,
      'resolvedUnitPrice': resolvedUnitPrice,
      'rule': rule?.toJson(),
      'source': source,
    };
  }
}

class AdminPricingPlan {
  final String basePriceSide;
  final String? chargeMode;
  final String? createdAt;
  final String currencyCode;
  final String? effectiveFrom;
  final String? effectiveTo;
  final String fallbackPolicy;
  final String id;
  final String minimumChargeAmount;
  final String planCode;
  final String planName;
  final String roundingMode;
  final String? settlementMode;
  final String status;
  final String? updatedAt;
  final String? version;

  AdminPricingPlan({
    required this.basePriceSide,
    this.chargeMode,
    this.createdAt,
    required this.currencyCode,
    this.effectiveFrom,
    this.effectiveTo,
    required this.fallbackPolicy,
    required this.id,
    required this.minimumChargeAmount,
    required this.planCode,
    required this.planName,
    required this.roundingMode,
    this.settlementMode,
    required this.status,
    this.updatedAt,
    this.version
  });

  factory AdminPricingPlan.fromJson(Map<String, dynamic> json) {
    return AdminPricingPlan(
      basePriceSide: (() {
        final value = json['basePriceSide']?.toString();
        if (value == null) {
          throw FormatException('AdminPricingPlan.basePriceSide is required');
        }
        return value;
      })(),
      chargeMode: json['chargeMode']?.toString(),
      createdAt: json['createdAt']?.toString(),
      currencyCode: (() {
        final value = json['currencyCode']?.toString();
        if (value == null) {
          throw FormatException('AdminPricingPlan.currencyCode is required');
        }
        return value;
      })(),
      effectiveFrom: json['effectiveFrom']?.toString(),
      effectiveTo: json['effectiveTo']?.toString(),
      fallbackPolicy: (() {
        final value = json['fallbackPolicy']?.toString();
        if (value == null) {
          throw FormatException('AdminPricingPlan.fallbackPolicy is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('AdminPricingPlan.id is required');
        }
        return value;
      })(),
      minimumChargeAmount: (() {
        final value = json['minimumChargeAmount']?.toString();
        if (value == null) {
          throw FormatException('AdminPricingPlan.minimumChargeAmount is required');
        }
        return value;
      })(),
      planCode: (() {
        final value = json['planCode']?.toString();
        if (value == null) {
          throw FormatException('AdminPricingPlan.planCode is required');
        }
        return value;
      })(),
      planName: (() {
        final value = json['planName']?.toString();
        if (value == null) {
          throw FormatException('AdminPricingPlan.planName is required');
        }
        return value;
      })(),
      roundingMode: (() {
        final value = json['roundingMode']?.toString();
        if (value == null) {
          throw FormatException('AdminPricingPlan.roundingMode is required');
        }
        return value;
      })(),
      settlementMode: json['settlementMode']?.toString(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('AdminPricingPlan.status is required');
        }
        return value;
      })(),
      updatedAt: json['updatedAt']?.toString(),
      version: json['version']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'basePriceSide': basePriceSide,
      'chargeMode': chargeMode,
      'createdAt': createdAt,
      'currencyCode': currencyCode,
      'effectiveFrom': effectiveFrom,
      'effectiveTo': effectiveTo,
      'fallbackPolicy': fallbackPolicy,
      'id': id,
      'minimumChargeAmount': minimumChargeAmount,
      'planCode': planCode,
      'planName': planName,
      'roundingMode': roundingMode,
      'settlementMode': settlementMode,
      'status': status,
      'updatedAt': updatedAt,
      'version': version,
    };
  }
}

class AdminPricingPlanListResponse {
  final List<AdminPricingPlan> items;
  final PageInfo pageInfo;

  AdminPricingPlanListResponse({
    required this.items,
    required this.pageInfo
  });

  factory AdminPricingPlanListResponse.fromJson(Map<String, dynamic> json) {
    return AdminPricingPlanListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AdminPricingPlanListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminPricingPlan.fromJson(map);
      })())
            .whereType<AdminPricingPlan>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('AdminPricingPlanListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class AdminPricingRule {
  final String? catalogKey;
  final List<Map<String, dynamic>>? conditions;
  final String? createdAt;
  final String? effectiveFrom;
  final String? effectiveTo;
  final String formulaMode;
  final String id;
  final String? markupAmount;
  final String? meterCode;
  final String? multiplier;
  final String? operationCode;
  final String? planCode;
  final String pricingPlanId;
  final int? priority;
  final String? productCode;
  final String? providerCode;
  final String? regionCode;
  final String ruleCode;
  final Map<String, dynamic>? schedule;
  final String status;
  final String? unitPriceOverride;
  final String? updatedAt;

  AdminPricingRule({
    this.catalogKey,
    this.conditions,
    this.createdAt,
    this.effectiveFrom,
    this.effectiveTo,
    required this.formulaMode,
    required this.id,
    this.markupAmount,
    this.meterCode,
    this.multiplier,
    this.operationCode,
    this.planCode,
    required this.pricingPlanId,
    this.priority,
    this.productCode,
    this.providerCode,
    this.regionCode,
    required this.ruleCode,
    this.schedule,
    required this.status,
    this.unitPriceOverride,
    this.updatedAt
  });

  factory AdminPricingRule.fromJson(Map<String, dynamic> json) {
    return AdminPricingRule(
      catalogKey: json['catalogKey']?.toString(),
      conditions: (() {
        final list = _sdkworkAsList(json['conditions']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => _sdkworkAsMap(item))
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      createdAt: json['createdAt']?.toString(),
      effectiveFrom: json['effectiveFrom']?.toString(),
      effectiveTo: json['effectiveTo']?.toString(),
      formulaMode: (() {
        final value = json['formulaMode']?.toString();
        if (value == null) {
          throw FormatException('AdminPricingRule.formulaMode is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('AdminPricingRule.id is required');
        }
        return value;
      })(),
      markupAmount: json['markupAmount']?.toString(),
      meterCode: json['meterCode']?.toString(),
      multiplier: json['multiplier']?.toString(),
      operationCode: json['operationCode']?.toString(),
      planCode: json['planCode']?.toString(),
      pricingPlanId: (() {
        final value = json['pricingPlanId']?.toString();
        if (value == null) {
          throw FormatException('AdminPricingRule.pricingPlanId is required');
        }
        return value;
      })(),
      priority: json['priority'] is int ? json['priority'] : null,
      productCode: json['productCode']?.toString(),
      providerCode: json['providerCode']?.toString(),
      regionCode: json['regionCode']?.toString(),
      ruleCode: (() {
        final value = json['ruleCode']?.toString();
        if (value == null) {
          throw FormatException('AdminPricingRule.ruleCode is required');
        }
        return value;
      })(),
      schedule: _sdkworkAsMap(json['schedule']),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('AdminPricingRule.status is required');
        }
        return value;
      })(),
      unitPriceOverride: json['unitPriceOverride']?.toString(),
      updatedAt: json['updatedAt']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'catalogKey': catalogKey,
      'conditions': conditions?.map((item) => item).toList(),
      'createdAt': createdAt,
      'effectiveFrom': effectiveFrom,
      'effectiveTo': effectiveTo,
      'formulaMode': formulaMode,
      'id': id,
      'markupAmount': markupAmount,
      'meterCode': meterCode,
      'multiplier': multiplier,
      'operationCode': operationCode,
      'planCode': planCode,
      'pricingPlanId': pricingPlanId,
      'priority': priority,
      'productCode': productCode,
      'providerCode': providerCode,
      'regionCode': regionCode,
      'ruleCode': ruleCode,
      'schedule': schedule,
      'status': status,
      'unitPriceOverride': unitPriceOverride,
      'updatedAt': updatedAt,
    };
  }
}

class AdminPricingRuleListResponse {
  final List<AdminPricingRule> items;
  final PageInfo pageInfo;

  AdminPricingRuleListResponse({
    required this.items,
    required this.pageInfo
  });

  factory AdminPricingRuleListResponse.fromJson(Map<String, dynamic> json) {
    return AdminPricingRuleListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AdminPricingRuleListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminPricingRule.fromJson(map);
      })())
            .whereType<AdminPricingRule>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('AdminPricingRuleListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class AdminRateCard {
  final String? createdAt;
  final String? effectiveFrom;
  final String? effectiveTo;
  final String id;
  final String? planCode;
  final String? planName;
  final String pricingPlanId;
  final int? priority;
  final String status;
  final String? subjectCode;
  final String? subjectId;
  final String subjectType;
  final String? updatedAt;

  AdminRateCard({
    this.createdAt,
    this.effectiveFrom,
    this.effectiveTo,
    required this.id,
    this.planCode,
    this.planName,
    required this.pricingPlanId,
    this.priority,
    required this.status,
    this.subjectCode,
    this.subjectId,
    required this.subjectType,
    this.updatedAt
  });

  factory AdminRateCard.fromJson(Map<String, dynamic> json) {
    return AdminRateCard(
      createdAt: json['createdAt']?.toString(),
      effectiveFrom: json['effectiveFrom']?.toString(),
      effectiveTo: json['effectiveTo']?.toString(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('AdminRateCard.id is required');
        }
        return value;
      })(),
      planCode: json['planCode']?.toString(),
      planName: json['planName']?.toString(),
      pricingPlanId: (() {
        final value = json['pricingPlanId']?.toString();
        if (value == null) {
          throw FormatException('AdminRateCard.pricingPlanId is required');
        }
        return value;
      })(),
      priority: json['priority'] is int ? json['priority'] : null,
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('AdminRateCard.status is required');
        }
        return value;
      })(),
      subjectCode: json['subjectCode']?.toString(),
      subjectId: json['subjectId']?.toString(),
      subjectType: (() {
        final value = json['subjectType']?.toString();
        if (value == null) {
          throw FormatException('AdminRateCard.subjectType is required');
        }
        return value;
      })(),
      updatedAt: json['updatedAt']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'createdAt': createdAt,
      'effectiveFrom': effectiveFrom,
      'effectiveTo': effectiveTo,
      'id': id,
      'planCode': planCode,
      'planName': planName,
      'pricingPlanId': pricingPlanId,
      'priority': priority,
      'status': status,
      'subjectCode': subjectCode,
      'subjectId': subjectId,
      'subjectType': subjectType,
      'updatedAt': updatedAt,
    };
  }
}

class AdminRateCardListResponse {
  final List<AdminRateCard> items;
  final PageInfo pageInfo;

  AdminRateCardListResponse({
    required this.items,
    required this.pageInfo
  });

  factory AdminRateCardListResponse.fromJson(Map<String, dynamic> json) {
    return AdminRateCardListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AdminRateCardListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminRateCard.fromJson(map);
      })())
            .whereType<AdminRateCard>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('AdminRateCardListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class AdminRechargePackage {


  AdminRechargePackage();

  factory AdminRechargePackage.fromJson(Map<String, dynamic> json) {
    return AdminRechargePackage();
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{};
  }
}

class AdminRechargeRecord {
  final String amount;
  final String id;
  final String method;
  final String status;
  final String time;
  final String tradeNo;
  final String usdCredited;
  final String user;
  final String userId;

  AdminRechargeRecord({
    required this.amount,
    required this.id,
    required this.method,
    required this.status,
    required this.time,
    required this.tradeNo,
    required this.usdCredited,
    required this.user,
    required this.userId
  });

  factory AdminRechargeRecord.fromJson(Map<String, dynamic> json) {
    return AdminRechargeRecord(
      amount: (() {
        final value = json['amount']?.toString();
        if (value == null) {
          throw FormatException('AdminRechargeRecord.amount is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('AdminRechargeRecord.id is required');
        }
        return value;
      })(),
      method: (() {
        final value = json['method']?.toString();
        if (value == null) {
          throw FormatException('AdminRechargeRecord.method is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('AdminRechargeRecord.status is required');
        }
        return value;
      })(),
      time: (() {
        final value = json['time']?.toString();
        if (value == null) {
          throw FormatException('AdminRechargeRecord.time is required');
        }
        return value;
      })(),
      tradeNo: (() {
        final value = json['tradeNo']?.toString();
        if (value == null) {
          throw FormatException('AdminRechargeRecord.tradeNo is required');
        }
        return value;
      })(),
      usdCredited: (() {
        final value = json['usdCredited']?.toString();
        if (value == null) {
          throw FormatException('AdminRechargeRecord.usdCredited is required');
        }
        return value;
      })(),
      user: (() {
        final value = json['user']?.toString();
        if (value == null) {
          throw FormatException('AdminRechargeRecord.user is required');
        }
        return value;
      })(),
      userId: (() {
        final value = json['userId']?.toString();
        if (value == null) {
          throw FormatException('AdminRechargeRecord.userId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'amount': amount,
      'id': id,
      'method': method,
      'status': status,
      'time': time,
      'tradeNo': tradeNo,
      'usdCredited': usdCredited,
      'user': user,
      'userId': userId,
    };
  }
}

class AdminRechargeRecordPage {
  final List<AdminRechargeRecord> items;
  final PageInfo pageInfo;

  AdminRechargeRecordPage({
    required this.items,
    required this.pageInfo
  });

  factory AdminRechargeRecordPage.fromJson(Map<String, dynamic> json) {
    return AdminRechargeRecordPage(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AdminRechargeRecordPage.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminRechargeRecord.fromJson(map);
      })())
            .whereType<AdminRechargeRecord>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('AdminRechargeRecordPage.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class AdminRechargeSettings {
  final String baseCurrencyCode;
  final String basePointsPerCny;
  final Map<String, String> currencyToCnyRates;

  AdminRechargeSettings({
    required this.baseCurrencyCode,
    required this.basePointsPerCny,
    required this.currencyToCnyRates
  });

  factory AdminRechargeSettings.fromJson(Map<String, dynamic> json) {
    return AdminRechargeSettings(
      baseCurrencyCode: (() {
        final value = json['baseCurrencyCode']?.toString();
        if (value == null) {
          throw FormatException('AdminRechargeSettings.baseCurrencyCode is required');
        }
        return value;
      })(),
      basePointsPerCny: (() {
        final value = json['basePointsPerCny']?.toString();
        if (value == null) {
          throw FormatException('AdminRechargeSettings.basePointsPerCny is required');
        }
        return value;
      })(),
      currencyToCnyRates: (() {
        final map = _sdkworkAsMap(json['currencyToCnyRates']);
        if (map == null) {
          throw FormatException('AdminRechargeSettings.currencyToCnyRates is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'baseCurrencyCode': baseCurrencyCode,
      'basePointsPerCny': basePointsPerCny,
      'currencyToCnyRates': currencyToCnyRates.map((key, item) => MapEntry(key, item)),
    };
  }
}

class AdminRecordLogItem {
  final UsageAttributionView attribution;
  final String baseInputPrice;
  final String baseOutputPrice;
  final String cacheReadPrice;
  final String cacheReadTokens;
  final String cost;
  final String currency;
  final String errorCode;
  final String errorMessage;
  final String errorType;
  final String gatewayRequestId;
  final String group;
  final String httpMethod;
  final int httpStatus;
  final String id;
  final String inputTokens;
  final String ip;
  final bool isStream;
  final String? membershipSeatAssignmentId;
  final String? membershipSeatNo;
  final String? membershipSubscriptionId;
  final String? membershipSubscriptionStatus;
  final String model;
  final String multiplier;
  final String? originalCurrencyAmount;
  final String? originalCurrencyCode;
  final String outputTokens;
  final String path;
  final String points;
  final String pointsPerUnit;
  final String providerNativeModel;
  final String reasoningEffort;
  final String regionCode;
  final String requestedModelCatalogKey;
  final String status;
  final String time;
  final String tokenName;
  final String totalTime;
  final String ttft;
  final String type;
  final String unitSize;
  final String user;
  final String userAgent;

  AdminRecordLogItem({
    required this.attribution,
    required this.baseInputPrice,
    required this.baseOutputPrice,
    required this.cacheReadPrice,
    required this.cacheReadTokens,
    required this.cost,
    required this.currency,
    required this.errorCode,
    required this.errorMessage,
    required this.errorType,
    required this.gatewayRequestId,
    required this.group,
    required this.httpMethod,
    required this.httpStatus,
    required this.id,
    required this.inputTokens,
    required this.ip,
    required this.isStream,
    this.membershipSeatAssignmentId,
    this.membershipSeatNo,
    this.membershipSubscriptionId,
    this.membershipSubscriptionStatus,
    required this.model,
    required this.multiplier,
    this.originalCurrencyAmount,
    this.originalCurrencyCode,
    required this.outputTokens,
    required this.path,
    required this.points,
    required this.pointsPerUnit,
    required this.providerNativeModel,
    required this.reasoningEffort,
    required this.regionCode,
    required this.requestedModelCatalogKey,
    required this.status,
    required this.time,
    required this.tokenName,
    required this.totalTime,
    required this.ttft,
    required this.type,
    required this.unitSize,
    required this.user,
    required this.userAgent
  });

  factory AdminRecordLogItem.fromJson(Map<String, dynamic> json) {
    return AdminRecordLogItem(
      attribution: (() {
        final map = _sdkworkAsMap(json['attribution']);
        if (map == null) {
          throw FormatException('AdminRecordLogItem.attribution is required');
        }
        return UsageAttributionView.fromJson(map);
      })(),
      baseInputPrice: (() {
        final value = json['baseInputPrice']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.baseInputPrice is required');
        }
        return value;
      })(),
      baseOutputPrice: (() {
        final value = json['baseOutputPrice']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.baseOutputPrice is required');
        }
        return value;
      })(),
      cacheReadPrice: (() {
        final value = json['cacheReadPrice']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.cacheReadPrice is required');
        }
        return value;
      })(),
      cacheReadTokens: (() {
        final value = json['cacheReadTokens']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.cacheReadTokens is required');
        }
        return value;
      })(),
      cost: (() {
        final value = json['cost']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.cost is required');
        }
        return value;
      })(),
      currency: (() {
        final value = json['currency']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.currency is required');
        }
        return value;
      })(),
      errorCode: (() {
        final value = json['errorCode']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.errorCode is required');
        }
        return value;
      })(),
      errorMessage: (() {
        final value = json['errorMessage']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.errorMessage is required');
        }
        return value;
      })(),
      errorType: (() {
        final value = json['errorType']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.errorType is required');
        }
        return value;
      })(),
      gatewayRequestId: (() {
        final value = json['gatewayRequestId']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.gatewayRequestId is required');
        }
        return value;
      })(),
      group: (() {
        final value = json['group']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.group is required');
        }
        return value;
      })(),
      httpMethod: (() {
        final value = json['httpMethod']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.httpMethod is required');
        }
        return value;
      })(),
      httpStatus: (() {
        final value = json['httpStatus'];
        if (value is! int) {
          throw FormatException('AdminRecordLogItem.httpStatus is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.id is required');
        }
        return value;
      })(),
      inputTokens: (() {
        final value = json['inputTokens']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.inputTokens is required');
        }
        return value;
      })(),
      ip: (() {
        final value = json['ip']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.ip is required');
        }
        return value;
      })(),
      isStream: (() {
        final value = json['isStream'];
        if (value is! bool) {
          throw FormatException('AdminRecordLogItem.isStream is required');
        }
        return value;
      })(),
      membershipSeatAssignmentId: json['membershipSeatAssignmentId']?.toString(),
      membershipSeatNo: json['membershipSeatNo']?.toString(),
      membershipSubscriptionId: json['membershipSubscriptionId']?.toString(),
      membershipSubscriptionStatus: json['membershipSubscriptionStatus']?.toString(),
      model: (() {
        final value = json['model']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.model is required');
        }
        return value;
      })(),
      multiplier: (() {
        final value = json['multiplier']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.multiplier is required');
        }
        return value;
      })(),
      originalCurrencyAmount: json['originalCurrencyAmount']?.toString(),
      originalCurrencyCode: json['originalCurrencyCode']?.toString(),
      outputTokens: (() {
        final value = json['outputTokens']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.outputTokens is required');
        }
        return value;
      })(),
      path: (() {
        final value = json['path']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.path is required');
        }
        return value;
      })(),
      points: (() {
        final value = json['points']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.points is required');
        }
        return value;
      })(),
      pointsPerUnit: (() {
        final value = json['pointsPerUnit']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.pointsPerUnit is required');
        }
        return value;
      })(),
      providerNativeModel: (() {
        final value = json['providerNativeModel']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.providerNativeModel is required');
        }
        return value;
      })(),
      reasoningEffort: (() {
        final value = json['reasoningEffort']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.reasoningEffort is required');
        }
        return value;
      })(),
      regionCode: (() {
        final value = json['regionCode']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.regionCode is required');
        }
        return value;
      })(),
      requestedModelCatalogKey: (() {
        final value = json['requestedModelCatalogKey']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.requestedModelCatalogKey is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.status is required');
        }
        return value;
      })(),
      time: (() {
        final value = json['time']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.time is required');
        }
        return value;
      })(),
      tokenName: (() {
        final value = json['tokenName']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.tokenName is required');
        }
        return value;
      })(),
      totalTime: (() {
        final value = json['totalTime']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.totalTime is required');
        }
        return value;
      })(),
      ttft: (() {
        final value = json['ttft']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.ttft is required');
        }
        return value;
      })(),
      type: (() {
        final value = json['type']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.type is required');
        }
        return value;
      })(),
      unitSize: (() {
        final value = json['unitSize']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.unitSize is required');
        }
        return value;
      })(),
      user: (() {
        final value = json['user']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.user is required');
        }
        return value;
      })(),
      userAgent: (() {
        final value = json['userAgent']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordLogItem.userAgent is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'attribution': attribution.toJson(),
      'baseInputPrice': baseInputPrice,
      'baseOutputPrice': baseOutputPrice,
      'cacheReadPrice': cacheReadPrice,
      'cacheReadTokens': cacheReadTokens,
      'cost': cost,
      'currency': currency,
      'errorCode': errorCode,
      'errorMessage': errorMessage,
      'errorType': errorType,
      'gatewayRequestId': gatewayRequestId,
      'group': group,
      'httpMethod': httpMethod,
      'httpStatus': httpStatus,
      'id': id,
      'inputTokens': inputTokens,
      'ip': ip,
      'isStream': isStream,
      'membershipSeatAssignmentId': membershipSeatAssignmentId,
      'membershipSeatNo': membershipSeatNo,
      'membershipSubscriptionId': membershipSubscriptionId,
      'membershipSubscriptionStatus': membershipSubscriptionStatus,
      'model': model,
      'multiplier': multiplier,
      'originalCurrencyAmount': originalCurrencyAmount,
      'originalCurrencyCode': originalCurrencyCode,
      'outputTokens': outputTokens,
      'path': path,
      'points': points,
      'pointsPerUnit': pointsPerUnit,
      'providerNativeModel': providerNativeModel,
      'reasoningEffort': reasoningEffort,
      'regionCode': regionCode,
      'requestedModelCatalogKey': requestedModelCatalogKey,
      'status': status,
      'time': time,
      'tokenName': tokenName,
      'totalTime': totalTime,
      'ttft': ttft,
      'type': type,
      'unitSize': unitSize,
      'user': user,
      'userAgent': userAgent,
    };
  }
}

class AdminRecordPage {
  final List<AdminRecordLogItem> items;
  final PageInfo pageInfo;

  AdminRecordPage({
    required this.items,
    required this.pageInfo
  });

  factory AdminRecordPage.fromJson(Map<String, dynamic> json) {
    return AdminRecordPage(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AdminRecordPage.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminRecordLogItem.fromJson(map);
      })())
            .whereType<AdminRecordLogItem>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('AdminRecordPage.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class AdminRecordSummary {
  final String cacheReadTokens;
  final List<Map<String, dynamic>> costs;
  final String? enterpriseOrderId;
  final String? firstRequestAt;
  final String inputTokens;
  final String? lastRequestAt;
  final String outputTokens;
  final String points;
  final String requestCount;
  final String resolvedSeatRequestCount;
  final String seatId;
  final String totalTokens;
  final String unresolvedSeatRequestCount;

  AdminRecordSummary({
    required this.cacheReadTokens,
    required this.costs,
    this.enterpriseOrderId,
    this.firstRequestAt,
    required this.inputTokens,
    this.lastRequestAt,
    required this.outputTokens,
    required this.points,
    required this.requestCount,
    required this.resolvedSeatRequestCount,
    required this.seatId,
    required this.totalTokens,
    required this.unresolvedSeatRequestCount
  });

  factory AdminRecordSummary.fromJson(Map<String, dynamic> json) {
    return AdminRecordSummary(
      cacheReadTokens: (() {
        final value = json['cacheReadTokens']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordSummary.cacheReadTokens is required');
        }
        return value;
      })(),
      costs: (() {
        final list = _sdkworkAsList(json['costs']);
        if (list == null) {
          throw FormatException('AdminRecordSummary.costs is required');
        }
        return list
            .map((item) => _sdkworkAsMap(item))
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      enterpriseOrderId: json['enterpriseOrderId']?.toString(),
      firstRequestAt: json['firstRequestAt']?.toString(),
      inputTokens: (() {
        final value = json['inputTokens']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordSummary.inputTokens is required');
        }
        return value;
      })(),
      lastRequestAt: json['lastRequestAt']?.toString(),
      outputTokens: (() {
        final value = json['outputTokens']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordSummary.outputTokens is required');
        }
        return value;
      })(),
      points: (() {
        final value = json['points']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordSummary.points is required');
        }
        return value;
      })(),
      requestCount: (() {
        final value = json['requestCount']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordSummary.requestCount is required');
        }
        return value;
      })(),
      resolvedSeatRequestCount: (() {
        final value = json['resolvedSeatRequestCount']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordSummary.resolvedSeatRequestCount is required');
        }
        return value;
      })(),
      seatId: (() {
        final value = json['seatId']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordSummary.seatId is required');
        }
        return value;
      })(),
      totalTokens: (() {
        final value = json['totalTokens']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordSummary.totalTokens is required');
        }
        return value;
      })(),
      unresolvedSeatRequestCount: (() {
        final value = json['unresolvedSeatRequestCount']?.toString();
        if (value == null) {
          throw FormatException('AdminRecordSummary.unresolvedSeatRequestCount is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'cacheReadTokens': cacheReadTokens,
      'costs': costs.map((item) => item).toList(),
      'enterpriseOrderId': enterpriseOrderId,
      'firstRequestAt': firstRequestAt,
      'inputTokens': inputTokens,
      'lastRequestAt': lastRequestAt,
      'outputTokens': outputTokens,
      'points': points,
      'requestCount': requestCount,
      'resolvedSeatRequestCount': resolvedSeatRequestCount,
      'seatId': seatId,
      'totalTokens': totalTokens,
      'unresolvedSeatRequestCount': unresolvedSeatRequestCount,
    };
  }
}

class AdminReferralRelation {
  final String claimedAt;
  final String id;
  final String inviteCode;
  final String invitee;
  final String inviter;
  final String rewardStatus;
  final String source;

  AdminReferralRelation({
    required this.claimedAt,
    required this.id,
    required this.inviteCode,
    required this.invitee,
    required this.inviter,
    required this.rewardStatus,
    required this.source
  });

  factory AdminReferralRelation.fromJson(Map<String, dynamic> json) {
    return AdminReferralRelation(
      claimedAt: (() {
        final value = json['claimedAt']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralRelation.claimedAt is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralRelation.id is required');
        }
        return value;
      })(),
      inviteCode: (() {
        final value = json['inviteCode']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralRelation.inviteCode is required');
        }
        return value;
      })(),
      invitee: (() {
        final value = json['invitee']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralRelation.invitee is required');
        }
        return value;
      })(),
      inviter: (() {
        final value = json['inviter']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralRelation.inviter is required');
        }
        return value;
      })(),
      rewardStatus: (() {
        final value = json['rewardStatus']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralRelation.rewardStatus is required');
        }
        return value;
      })(),
      source: (() {
        final value = json['source']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralRelation.source is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'claimedAt': claimedAt,
      'id': id,
      'inviteCode': inviteCode,
      'invitee': invitee,
      'inviter': inviter,
      'rewardStatus': rewardStatus,
      'source': source,
    };
  }
}

class AdminReferralRelationListResponse {
  final List<AdminReferralRelation> items;
  final PageInfo pageInfo;

  AdminReferralRelationListResponse({
    required this.items,
    required this.pageInfo
  });

  factory AdminReferralRelationListResponse.fromJson(Map<String, dynamic> json) {
    return AdminReferralRelationListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AdminReferralRelationListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminReferralRelation.fromJson(map);
      })())
            .whereType<AdminReferralRelation>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('AdminReferralRelationListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class AdminReferralStat {
  final String bonusAwarded;
  final String id;
  final String inviter;
  final String link;
  final String totalInvited;
  final String totalRevenue;

  AdminReferralStat({
    required this.bonusAwarded,
    required this.id,
    required this.inviter,
    required this.link,
    required this.totalInvited,
    required this.totalRevenue
  });

  factory AdminReferralStat.fromJson(Map<String, dynamic> json) {
    return AdminReferralStat(
      bonusAwarded: (() {
        final value = json['bonusAwarded']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralStat.bonusAwarded is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralStat.id is required');
        }
        return value;
      })(),
      inviter: (() {
        final value = json['inviter']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralStat.inviter is required');
        }
        return value;
      })(),
      link: (() {
        final value = json['link']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralStat.link is required');
        }
        return value;
      })(),
      totalInvited: (() {
        final value = json['totalInvited']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralStat.totalInvited is required');
        }
        return value;
      })(),
      totalRevenue: (() {
        final value = json['totalRevenue']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralStat.totalRevenue is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'bonusAwarded': bonusAwarded,
      'id': id,
      'inviter': inviter,
      'link': link,
      'totalInvited': totalInvited,
      'totalRevenue': totalRevenue,
    };
  }
}

class AdminReferralStatListResponse {
  final List<AdminReferralStat> items;
  final PageInfo pageInfo;

  AdminReferralStatListResponse({
    required this.items,
    required this.pageInfo
  });

  factory AdminReferralStatListResponse.fromJson(Map<String, dynamic> json) {
    return AdminReferralStatListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AdminReferralStatListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminReferralStat.fromJson(map);
      })())
            .whereType<AdminReferralStat>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('AdminReferralStatListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class AdminReferralStrategy {
  final String description;
  final String endsAt;
  final String id;
  final String maxRewardsPerInviter;
  final String name;
  final String rewardTarget;
  final String rewardType;
  final String rewardValue;
  final String startsAt;
  final String status;
  final String triggerEvent;
  final String updatedAt;

  AdminReferralStrategy({
    required this.description,
    required this.endsAt,
    required this.id,
    required this.maxRewardsPerInviter,
    required this.name,
    required this.rewardTarget,
    required this.rewardType,
    required this.rewardValue,
    required this.startsAt,
    required this.status,
    required this.triggerEvent,
    required this.updatedAt
  });

  factory AdminReferralStrategy.fromJson(Map<String, dynamic> json) {
    return AdminReferralStrategy(
      description: (() {
        final value = json['description']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralStrategy.description is required');
        }
        return value;
      })(),
      endsAt: (() {
        final value = json['endsAt']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralStrategy.endsAt is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralStrategy.id is required');
        }
        return value;
      })(),
      maxRewardsPerInviter: (() {
        final value = json['maxRewardsPerInviter']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralStrategy.maxRewardsPerInviter is required');
        }
        return value;
      })(),
      name: (() {
        final value = json['name']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralStrategy.name is required');
        }
        return value;
      })(),
      rewardTarget: (() {
        final value = json['rewardTarget']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralStrategy.rewardTarget is required');
        }
        return value;
      })(),
      rewardType: (() {
        final value = json['rewardType']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralStrategy.rewardType is required');
        }
        return value;
      })(),
      rewardValue: (() {
        final value = json['rewardValue']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralStrategy.rewardValue is required');
        }
        return value;
      })(),
      startsAt: (() {
        final value = json['startsAt']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralStrategy.startsAt is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralStrategy.status is required');
        }
        return value;
      })(),
      triggerEvent: (() {
        final value = json['triggerEvent']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralStrategy.triggerEvent is required');
        }
        return value;
      })(),
      updatedAt: (() {
        final value = json['updatedAt']?.toString();
        if (value == null) {
          throw FormatException('AdminReferralStrategy.updatedAt is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'description': description,
      'endsAt': endsAt,
      'id': id,
      'maxRewardsPerInviter': maxRewardsPerInviter,
      'name': name,
      'rewardTarget': rewardTarget,
      'rewardType': rewardType,
      'rewardValue': rewardValue,
      'startsAt': startsAt,
      'status': status,
      'triggerEvent': triggerEvent,
      'updatedAt': updatedAt,
    };
  }
}

class AdminReferralStrategyListResponse {
  final List<AdminReferralStrategy> items;
  final PageInfo pageInfo;

  AdminReferralStrategyListResponse({
    required this.items,
    required this.pageInfo
  });

  factory AdminReferralStrategyListResponse.fromJson(Map<String, dynamic> json) {
    return AdminReferralStrategyListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AdminReferralStrategyListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminReferralStrategy.fromJson(map);
      })())
            .whereType<AdminReferralStrategy>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('AdminReferralStrategyListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class AdminReferralStrategyMutationRequest {
  final String? description;
  final String? endsAt;
  final int? maxRewardsPerInviter;
  final String? name;
  final String? rewardTarget;
  final String? rewardType;
  final String? rewardValue;
  final String? startsAt;
  final String? status;
  final String? triggerEvent;

  AdminReferralStrategyMutationRequest({
    this.description,
    this.endsAt,
    this.maxRewardsPerInviter,
    this.name,
    this.rewardTarget,
    this.rewardType,
    this.rewardValue,
    this.startsAt,
    this.status,
    this.triggerEvent
  });

  factory AdminReferralStrategyMutationRequest.fromJson(Map<String, dynamic> json) {
    return AdminReferralStrategyMutationRequest(
      description: json['description']?.toString(),
      endsAt: json['endsAt']?.toString(),
      maxRewardsPerInviter: json['maxRewardsPerInviter'] is int ? json['maxRewardsPerInviter'] : null,
      name: json['name']?.toString(),
      rewardTarget: json['rewardTarget']?.toString(),
      rewardType: json['rewardType']?.toString(),
      rewardValue: json['rewardValue']?.toString(),
      startsAt: json['startsAt']?.toString(),
      status: json['status']?.toString(),
      triggerEvent: json['triggerEvent']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'description': description,
      'endsAt': endsAt,
      'maxRewardsPerInviter': maxRewardsPerInviter,
      'name': name,
      'rewardTarget': rewardTarget,
      'rewardType': rewardType,
      'rewardValue': rewardValue,
      'startsAt': startsAt,
      'status': status,
      'triggerEvent': triggerEvent,
    };
  }
}

class AdminRegistryDiscoverResponse {
  final String serviceName;
  final List<Map<String, dynamic>> targets;

  AdminRegistryDiscoverResponse({
    required this.serviceName,
    required this.targets
  });

  factory AdminRegistryDiscoverResponse.fromJson(Map<String, dynamic> json) {
    return AdminRegistryDiscoverResponse(
      serviceName: (() {
        final value = json['serviceName']?.toString();
        if (value == null) {
          throw FormatException('AdminRegistryDiscoverResponse.serviceName is required');
        }
        return value;
      })(),
      targets: (() {
        final list = _sdkworkAsList(json['targets']);
        if (list == null) {
          throw FormatException('AdminRegistryDiscoverResponse.targets is required');
        }
        return list
            .map((item) => _sdkworkAsMap(item))
            .whereType<Map<String, dynamic>>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'serviceName': serviceName,
      'targets': targets.map((item) => item).toList(),
    };
  }
}

class AdminRegistryInstancePage {
  final List<AdminRegistryInstanceItem> items;
  final PageInfo pageInfo;

  AdminRegistryInstancePage({
    required this.items,
    required this.pageInfo
  });

  factory AdminRegistryInstancePage.fromJson(Map<String, dynamic> json) {
    return AdminRegistryInstancePage(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AdminRegistryInstancePage.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminRegistryInstanceItem.fromJson(map);
      })())
            .whereType<AdminRegistryInstanceItem>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('AdminRegistryInstancePage.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class AdminRegistryRegisterRequest {
  final String endpoint;
  final String instanceId;
  final int? leaseTtlSeconds;
  final Map<String, String>? metadata;
  final int? priority;
  final String? region;
  final String serviceName;
  final String? version;
  final int? weight;
  final String? zone;

  AdminRegistryRegisterRequest({
    required this.endpoint,
    required this.instanceId,
    this.leaseTtlSeconds,
    this.metadata,
    this.priority,
    this.region,
    required this.serviceName,
    this.version,
    this.weight,
    this.zone
  });

  factory AdminRegistryRegisterRequest.fromJson(Map<String, dynamic> json) {
    return AdminRegistryRegisterRequest(
      endpoint: (() {
        final value = json['endpoint']?.toString();
        if (value == null) {
          throw FormatException('AdminRegistryRegisterRequest.endpoint is required');
        }
        return value;
      })(),
      instanceId: (() {
        final value = json['instanceId']?.toString();
        if (value == null) {
          throw FormatException('AdminRegistryRegisterRequest.instanceId is required');
        }
        return value;
      })(),
      leaseTtlSeconds: json['leaseTtlSeconds'] is int ? json['leaseTtlSeconds'] : null,
      metadata: (() {
        final map = _sdkworkAsMap(json['metadata']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      priority: json['priority'] is int ? json['priority'] : null,
      region: json['region']?.toString(),
      serviceName: (() {
        final value = json['serviceName']?.toString();
        if (value == null) {
          throw FormatException('AdminRegistryRegisterRequest.serviceName is required');
        }
        return value;
      })(),
      version: json['version']?.toString(),
      weight: json['weight'] is int ? json['weight'] : null,
      zone: json['zone']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'endpoint': endpoint,
      'instanceId': instanceId,
      'leaseTtlSeconds': leaseTtlSeconds,
      'metadata': metadata?.map((key, item) => MapEntry(key, item)),
      'priority': priority,
      'region': region,
      'serviceName': serviceName,
      'version': version,
      'weight': weight,
      'zone': zone,
    };
  }
}

class AdminRegistryRegistration {
  final String endpoint;
  final int expiresAtMs;
  final String instanceId;
  final String leaseId;

  AdminRegistryRegistration({
    required this.endpoint,
    required this.expiresAtMs,
    required this.instanceId,
    required this.leaseId
  });

  factory AdminRegistryRegistration.fromJson(Map<String, dynamic> json) {
    return AdminRegistryRegistration(
      endpoint: (() {
        final value = json['endpoint']?.toString();
        if (value == null) {
          throw FormatException('AdminRegistryRegistration.endpoint is required');
        }
        return value;
      })(),
      expiresAtMs: (() {
        final value = json['expiresAtMs'];
        if (value is! int) {
          throw FormatException('AdminRegistryRegistration.expiresAtMs is required');
        }
        return value;
      })(),
      instanceId: (() {
        final value = json['instanceId']?.toString();
        if (value == null) {
          throw FormatException('AdminRegistryRegistration.instanceId is required');
        }
        return value;
      })(),
      leaseId: (() {
        final value = json['leaseId']?.toString();
        if (value == null) {
          throw FormatException('AdminRegistryRegistration.leaseId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'endpoint': endpoint,
      'expiresAtMs': expiresAtMs,
      'instanceId': instanceId,
      'leaseId': leaseId,
    };
  }
}

class AdminRegistryRenewRequest {
  final int? leaseTtlSeconds;

  AdminRegistryRenewRequest({
    this.leaseTtlSeconds
  });

  factory AdminRegistryRenewRequest.fromJson(Map<String, dynamic> json) {
    return AdminRegistryRenewRequest(
      leaseTtlSeconds: json['leaseTtlSeconds'] is int ? json['leaseTtlSeconds'] : null
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'leaseTtlSeconds': leaseTtlSeconds,
    };
  }
}

class AdminRegistryServicesResponse {
  final List<String> services;

  AdminRegistryServicesResponse({
    required this.services
  });

  factory AdminRegistryServicesResponse.fromJson(Map<String, dynamic> json) {
    return AdminRegistryServicesResponse(
      services: (() {
        final list = _sdkworkAsList(json['services']);
        if (list == null) {
          throw FormatException('AdminRegistryServicesResponse.services is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'services': services.map((item) => item).toList(),
    };
  }
}

class AdminRuntimeRegionSettingsResponse {
  final String currentRegionCode;
  final String currentRegionName;
  final String remark;

  AdminRuntimeRegionSettingsResponse({
    required this.currentRegionCode,
    required this.currentRegionName,
    required this.remark
  });

  factory AdminRuntimeRegionSettingsResponse.fromJson(Map<String, dynamic> json) {
    return AdminRuntimeRegionSettingsResponse(
      currentRegionCode: (() {
        final value = json['currentRegionCode']?.toString();
        if (value == null) {
          throw FormatException('AdminRuntimeRegionSettingsResponse.currentRegionCode is required');
        }
        return value;
      })(),
      currentRegionName: (() {
        final value = json['currentRegionName']?.toString();
        if (value == null) {
          throw FormatException('AdminRuntimeRegionSettingsResponse.currentRegionName is required');
        }
        return value;
      })(),
      remark: (() {
        final value = json['remark']?.toString();
        if (value == null) {
          throw FormatException('AdminRuntimeRegionSettingsResponse.remark is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'currentRegionCode': currentRegionCode,
      'currentRegionName': currentRegionName,
      'remark': remark,
    };
  }
}

class AdminRuntimeRegionSettingsUpdateRequest {
  final String currentRegionCode;
  final String currentRegionName;
  final String remark;

  AdminRuntimeRegionSettingsUpdateRequest({
    required this.currentRegionCode,
    required this.currentRegionName,
    required this.remark
  });

  factory AdminRuntimeRegionSettingsUpdateRequest.fromJson(Map<String, dynamic> json) {
    return AdminRuntimeRegionSettingsUpdateRequest(
      currentRegionCode: (() {
        final value = json['currentRegionCode']?.toString();
        if (value == null) {
          throw FormatException('AdminRuntimeRegionSettingsUpdateRequest.currentRegionCode is required');
        }
        return value;
      })(),
      currentRegionName: (() {
        final value = json['currentRegionName']?.toString();
        if (value == null) {
          throw FormatException('AdminRuntimeRegionSettingsUpdateRequest.currentRegionName is required');
        }
        return value;
      })(),
      remark: (() {
        final value = json['remark']?.toString();
        if (value == null) {
          throw FormatException('AdminRuntimeRegionSettingsUpdateRequest.remark is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'currentRegionCode': currentRegionCode,
      'currentRegionName': currentRegionName,
      'remark': remark,
    };
  }
}

class AdminServiceNodeCreateRequest {
  final String? baseUrl;
  final String? deploymentProfile;
  final String? domain;
  final List<String>? domains;
  final String? ip;
  final String name;
  final String? remark;
  final String? status;

  AdminServiceNodeCreateRequest({
    this.baseUrl,
    this.deploymentProfile,
    this.domain,
    this.domains,
    this.ip,
    required this.name,
    this.remark,
    this.status
  });

  factory AdminServiceNodeCreateRequest.fromJson(Map<String, dynamic> json) {
    return AdminServiceNodeCreateRequest(
      baseUrl: json['baseUrl']?.toString(),
      deploymentProfile: json['deploymentProfile']?.toString(),
      domain: json['domain']?.toString(),
      domains: (() {
        final list = _sdkworkAsList(json['domains']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      ip: json['ip']?.toString(),
      name: (() {
        final value = json['name']?.toString();
        if (value == null) {
          throw FormatException('AdminServiceNodeCreateRequest.name is required');
        }
        return value;
      })(),
      remark: json['remark']?.toString(),
      status: json['status']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'baseUrl': baseUrl,
      'deploymentProfile': deploymentProfile,
      'domain': domain,
      'domains': domains?.map((item) => item).toList(),
      'ip': ip,
      'name': name,
      'remark': remark,
      'status': status,
    };
  }
}

class AdminServiceNodeItem {
  final String baseUrl;
  final String deploymentProfile;
  final String domain;
  final List<String> domains;
  final String healthStatus;
  final String id;
  final String ip;
  final String name;
  final String remark;
  final String status;
  final String updatedAt;

  AdminServiceNodeItem({
    required this.baseUrl,
    required this.deploymentProfile,
    required this.domain,
    required this.domains,
    required this.healthStatus,
    required this.id,
    required this.ip,
    required this.name,
    required this.remark,
    required this.status,
    required this.updatedAt
  });

  factory AdminServiceNodeItem.fromJson(Map<String, dynamic> json) {
    return AdminServiceNodeItem(
      baseUrl: (() {
        final value = json['baseUrl']?.toString();
        if (value == null) {
          throw FormatException('AdminServiceNodeItem.baseUrl is required');
        }
        return value;
      })(),
      deploymentProfile: (() {
        final value = json['deploymentProfile']?.toString();
        if (value == null) {
          throw FormatException('AdminServiceNodeItem.deploymentProfile is required');
        }
        return value;
      })(),
      domain: (() {
        final value = json['domain']?.toString();
        if (value == null) {
          throw FormatException('AdminServiceNodeItem.domain is required');
        }
        return value;
      })(),
      domains: (() {
        final list = _sdkworkAsList(json['domains']);
        if (list == null) {
          throw FormatException('AdminServiceNodeItem.domains is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      healthStatus: (() {
        final value = json['healthStatus']?.toString();
        if (value == null) {
          throw FormatException('AdminServiceNodeItem.healthStatus is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('AdminServiceNodeItem.id is required');
        }
        return value;
      })(),
      ip: (() {
        final value = json['ip']?.toString();
        if (value == null) {
          throw FormatException('AdminServiceNodeItem.ip is required');
        }
        return value;
      })(),
      name: (() {
        final value = json['name']?.toString();
        if (value == null) {
          throw FormatException('AdminServiceNodeItem.name is required');
        }
        return value;
      })(),
      remark: (() {
        final value = json['remark']?.toString();
        if (value == null) {
          throw FormatException('AdminServiceNodeItem.remark is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('AdminServiceNodeItem.status is required');
        }
        return value;
      })(),
      updatedAt: (() {
        final value = json['updatedAt']?.toString();
        if (value == null) {
          throw FormatException('AdminServiceNodeItem.updatedAt is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'baseUrl': baseUrl,
      'deploymentProfile': deploymentProfile,
      'domain': domain,
      'domains': domains.map((item) => item).toList(),
      'healthStatus': healthStatus,
      'id': id,
      'ip': ip,
      'name': name,
      'remark': remark,
      'status': status,
      'updatedAt': updatedAt,
    };
  }
}

class AdminServiceNodePage {
  final List<Map<String, dynamic>> items;
  final PageInfo pageInfo;

  AdminServiceNodePage({
    required this.items,
    required this.pageInfo
  });

  factory AdminServiceNodePage.fromJson(Map<String, dynamic> json) {
    return AdminServiceNodePage(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AdminServiceNodePage.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, nestedItem) {
          final deserialized = nestedItem?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })())
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('AdminServiceNodePage.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.map((key, nestedItem) => MapEntry(key, nestedItem))).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class AdminServiceNodeStatusUpdateRequest {
  final String status;

  AdminServiceNodeStatusUpdateRequest({
    required this.status
  });

  factory AdminServiceNodeStatusUpdateRequest.fromJson(Map<String, dynamic> json) {
    return AdminServiceNodeStatusUpdateRequest(
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('AdminServiceNodeStatusUpdateRequest.status is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'status': status,
    };
  }
}

class AdminServiceNodeUpdateRequest {
  final String? baseUrl;
  final String? deploymentProfile;
  final String? domain;
  final List<String>? domains;
  final String? ip;
  final String? name;
  final String? remark;

  AdminServiceNodeUpdateRequest({
    this.baseUrl,
    this.deploymentProfile,
    this.domain,
    this.domains,
    this.ip,
    this.name,
    this.remark
  });

  factory AdminServiceNodeUpdateRequest.fromJson(Map<String, dynamic> json) {
    return AdminServiceNodeUpdateRequest(
      baseUrl: json['baseUrl']?.toString(),
      deploymentProfile: json['deploymentProfile']?.toString(),
      domain: json['domain']?.toString(),
      domains: (() {
        final list = _sdkworkAsList(json['domains']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      ip: json['ip']?.toString(),
      name: json['name']?.toString(),
      remark: json['remark']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'baseUrl': baseUrl,
      'deploymentProfile': deploymentProfile,
      'domain': domain,
      'domains': domains?.map((item) => item).toList(),
      'ip': ip,
      'name': name,
      'remark': remark,
    };
  }
}

class AdminSiteSettingsResponse {
  final String accentColor;
  final Map<String, dynamic> adminModules;
  final String brandColor;
  final MediaResource? communityGroupQrCode;
  final bool? communityGroupQrCodeEnabled;
  final String customCss;
  final String description;
  final Map<String, String> descriptionI18n;
  final String docsUrl;
  final MediaResource? douyinQrCode;
  final bool? douyinQrCodeEnabled;
  final Map<String, dynamic> downloads;
  final MediaResource favicon;
  final bool? footerBrandEnabled;
  final bool? footerCompanyLinksEnabled;
  final String footerCopyright;
  final Map<String, String> footerCopyrightI18n;
  final bool? footerLegalEnabled;
  final bool? footerNewsletterEnabled;
  final bool? footerProductLinksEnabled;
  final bool? footerQrCodesEnabled;
  final bool? footerResourceLinksEnabled;
  final bool? footerSocialBilibiliEnabled;
  final String? footerSocialBilibiliUrl;
  final bool? footerSocialDiscordEnabled;
  final String? footerSocialDiscordUrl;
  final bool? footerSocialDouyinEnabled;
  final String? footerSocialDouyinUrl;
  final bool? footerSocialEmailEnabled;
  final String? footerSocialEmailUrl;
  final bool? footerSocialEnabled;
  final bool? footerSocialGithubEnabled;
  final String? footerSocialGithubUrl;
  final bool? footerSocialLinkedinEnabled;
  final String? footerSocialLinkedinUrl;
  final bool? footerSocialTelegramEnabled;
  final String? footerSocialTelegramUrl;
  final bool? footerSocialTwitterEnabled;
  final String? footerSocialTwitterUrl;
  final bool? footerSocialWeiboEnabled;
  final String? footerSocialWeiboUrl;
  final bool? footerSocialXiaohongshuEnabled;
  final String? footerSocialXiaohongshuUrl;
  final bool? footerSocialYoutubeEnabled;
  final String? footerSocialYoutubeUrl;
  final bool? footerSocialZhihuEnabled;
  final String? footerSocialZhihuUrl;
  final Map<String, dynamic> homepage;
  final MediaResource icon;
  final String icpRecordNumber;
  final String icpRecordUrl;
  final MediaResource logo;
  final MediaResource? officialAccountQrCode;
  final bool? officialAccountQrCodeEnabled;
  final String policeRecordNumber;
  final String policeRecordUrl;
  final String privacyUrl;
  final String seoDescription;
  final Map<String, String> seoDescriptionI18n;
  final String seoTitle;
  final Map<String, String> seoTitleI18n;
  final String shortName;
  final Map<String, String> shortNameI18n;
  final String siteName;
  final Map<String, String> siteNameI18n;
  final String supportUrl;
  final String termsUrl;
  final MediaResource? videoChannelQrCode;
  final bool? videoChannelQrCodeEnabled;

  AdminSiteSettingsResponse({
    required this.accentColor,
    required this.adminModules,
    required this.brandColor,
    this.communityGroupQrCode,
    this.communityGroupQrCodeEnabled,
    required this.customCss,
    required this.description,
    required this.descriptionI18n,
    required this.docsUrl,
    this.douyinQrCode,
    this.douyinQrCodeEnabled,
    required this.downloads,
    required this.favicon,
    this.footerBrandEnabled,
    this.footerCompanyLinksEnabled,
    required this.footerCopyright,
    required this.footerCopyrightI18n,
    this.footerLegalEnabled,
    this.footerNewsletterEnabled,
    this.footerProductLinksEnabled,
    this.footerQrCodesEnabled,
    this.footerResourceLinksEnabled,
    this.footerSocialBilibiliEnabled,
    this.footerSocialBilibiliUrl,
    this.footerSocialDiscordEnabled,
    this.footerSocialDiscordUrl,
    this.footerSocialDouyinEnabled,
    this.footerSocialDouyinUrl,
    this.footerSocialEmailEnabled,
    this.footerSocialEmailUrl,
    this.footerSocialEnabled,
    this.footerSocialGithubEnabled,
    this.footerSocialGithubUrl,
    this.footerSocialLinkedinEnabled,
    this.footerSocialLinkedinUrl,
    this.footerSocialTelegramEnabled,
    this.footerSocialTelegramUrl,
    this.footerSocialTwitterEnabled,
    this.footerSocialTwitterUrl,
    this.footerSocialWeiboEnabled,
    this.footerSocialWeiboUrl,
    this.footerSocialXiaohongshuEnabled,
    this.footerSocialXiaohongshuUrl,
    this.footerSocialYoutubeEnabled,
    this.footerSocialYoutubeUrl,
    this.footerSocialZhihuEnabled,
    this.footerSocialZhihuUrl,
    required this.homepage,
    required this.icon,
    required this.icpRecordNumber,
    required this.icpRecordUrl,
    required this.logo,
    this.officialAccountQrCode,
    this.officialAccountQrCodeEnabled,
    required this.policeRecordNumber,
    required this.policeRecordUrl,
    required this.privacyUrl,
    required this.seoDescription,
    required this.seoDescriptionI18n,
    required this.seoTitle,
    required this.seoTitleI18n,
    required this.shortName,
    required this.shortNameI18n,
    required this.siteName,
    required this.siteNameI18n,
    required this.supportUrl,
    required this.termsUrl,
    this.videoChannelQrCode,
    this.videoChannelQrCodeEnabled
  });

  factory AdminSiteSettingsResponse.fromJson(Map<String, dynamic> json) {
    return AdminSiteSettingsResponse(
      accentColor: (() {
        final value = json['accentColor']?.toString();
        if (value == null) {
          throw FormatException('AdminSiteSettingsResponse.accentColor is required');
        }
        return value;
      })(),
      adminModules: (() {
        final map = _sdkworkAsMap(json['adminModules']);
        if (map == null) {
          throw FormatException('AdminSiteSettingsResponse.adminModules is required');
        }
        return map;
      })(),
      brandColor: (() {
        final value = json['brandColor']?.toString();
        if (value == null) {
          throw FormatException('AdminSiteSettingsResponse.brandColor is required');
        }
        return value;
      })(),
      communityGroupQrCode: (() {
        final map = _sdkworkAsMap(json['communityGroupQrCode']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      communityGroupQrCodeEnabled: json['communityGroupQrCodeEnabled'] is bool ? json['communityGroupQrCodeEnabled'] : null,
      customCss: (() {
        final value = json['customCss']?.toString();
        if (value == null) {
          throw FormatException('AdminSiteSettingsResponse.customCss is required');
        }
        return value;
      })(),
      description: (() {
        final value = json['description']?.toString();
        if (value == null) {
          throw FormatException('AdminSiteSettingsResponse.description is required');
        }
        return value;
      })(),
      descriptionI18n: (() {
        final map = _sdkworkAsMap(json['descriptionI18n']);
        if (map == null) {
          throw FormatException('AdminSiteSettingsResponse.descriptionI18n is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      docsUrl: (() {
        final value = json['docsUrl']?.toString();
        if (value == null) {
          throw FormatException('AdminSiteSettingsResponse.docsUrl is required');
        }
        return value;
      })(),
      douyinQrCode: (() {
        final map = _sdkworkAsMap(json['douyinQrCode']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      douyinQrCodeEnabled: json['douyinQrCodeEnabled'] is bool ? json['douyinQrCodeEnabled'] : null,
      downloads: (() {
        final map = _sdkworkAsMap(json['downloads']);
        if (map == null) {
          throw FormatException('AdminSiteSettingsResponse.downloads is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      favicon: (() {
        final map = _sdkworkAsMap(json['favicon']);
        if (map == null) {
          throw FormatException('AdminSiteSettingsResponse.favicon is required');
        }
        return MediaResource.fromJson(map);
      })(),
      footerBrandEnabled: json['footerBrandEnabled'] is bool ? json['footerBrandEnabled'] : null,
      footerCompanyLinksEnabled: json['footerCompanyLinksEnabled'] is bool ? json['footerCompanyLinksEnabled'] : null,
      footerCopyright: (() {
        final value = json['footerCopyright']?.toString();
        if (value == null) {
          throw FormatException('AdminSiteSettingsResponse.footerCopyright is required');
        }
        return value;
      })(),
      footerCopyrightI18n: (() {
        final map = _sdkworkAsMap(json['footerCopyrightI18n']);
        if (map == null) {
          throw FormatException('AdminSiteSettingsResponse.footerCopyrightI18n is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      footerLegalEnabled: json['footerLegalEnabled'] is bool ? json['footerLegalEnabled'] : null,
      footerNewsletterEnabled: json['footerNewsletterEnabled'] is bool ? json['footerNewsletterEnabled'] : null,
      footerProductLinksEnabled: json['footerProductLinksEnabled'] is bool ? json['footerProductLinksEnabled'] : null,
      footerQrCodesEnabled: json['footerQrCodesEnabled'] is bool ? json['footerQrCodesEnabled'] : null,
      footerResourceLinksEnabled: json['footerResourceLinksEnabled'] is bool ? json['footerResourceLinksEnabled'] : null,
      footerSocialBilibiliEnabled: json['footerSocialBilibiliEnabled'] is bool ? json['footerSocialBilibiliEnabled'] : null,
      footerSocialBilibiliUrl: json['footerSocialBilibiliUrl']?.toString(),
      footerSocialDiscordEnabled: json['footerSocialDiscordEnabled'] is bool ? json['footerSocialDiscordEnabled'] : null,
      footerSocialDiscordUrl: json['footerSocialDiscordUrl']?.toString(),
      footerSocialDouyinEnabled: json['footerSocialDouyinEnabled'] is bool ? json['footerSocialDouyinEnabled'] : null,
      footerSocialDouyinUrl: json['footerSocialDouyinUrl']?.toString(),
      footerSocialEmailEnabled: json['footerSocialEmailEnabled'] is bool ? json['footerSocialEmailEnabled'] : null,
      footerSocialEmailUrl: json['footerSocialEmailUrl']?.toString(),
      footerSocialEnabled: json['footerSocialEnabled'] is bool ? json['footerSocialEnabled'] : null,
      footerSocialGithubEnabled: json['footerSocialGithubEnabled'] is bool ? json['footerSocialGithubEnabled'] : null,
      footerSocialGithubUrl: json['footerSocialGithubUrl']?.toString(),
      footerSocialLinkedinEnabled: json['footerSocialLinkedinEnabled'] is bool ? json['footerSocialLinkedinEnabled'] : null,
      footerSocialLinkedinUrl: json['footerSocialLinkedinUrl']?.toString(),
      footerSocialTelegramEnabled: json['footerSocialTelegramEnabled'] is bool ? json['footerSocialTelegramEnabled'] : null,
      footerSocialTelegramUrl: json['footerSocialTelegramUrl']?.toString(),
      footerSocialTwitterEnabled: json['footerSocialTwitterEnabled'] is bool ? json['footerSocialTwitterEnabled'] : null,
      footerSocialTwitterUrl: json['footerSocialTwitterUrl']?.toString(),
      footerSocialWeiboEnabled: json['footerSocialWeiboEnabled'] is bool ? json['footerSocialWeiboEnabled'] : null,
      footerSocialWeiboUrl: json['footerSocialWeiboUrl']?.toString(),
      footerSocialXiaohongshuEnabled: json['footerSocialXiaohongshuEnabled'] is bool ? json['footerSocialXiaohongshuEnabled'] : null,
      footerSocialXiaohongshuUrl: json['footerSocialXiaohongshuUrl']?.toString(),
      footerSocialYoutubeEnabled: json['footerSocialYoutubeEnabled'] is bool ? json['footerSocialYoutubeEnabled'] : null,
      footerSocialYoutubeUrl: json['footerSocialYoutubeUrl']?.toString(),
      footerSocialZhihuEnabled: json['footerSocialZhihuEnabled'] is bool ? json['footerSocialZhihuEnabled'] : null,
      footerSocialZhihuUrl: json['footerSocialZhihuUrl']?.toString(),
      homepage: (() {
        final map = _sdkworkAsMap(json['homepage']);
        if (map == null) {
          throw FormatException('AdminSiteSettingsResponse.homepage is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      icon: (() {
        final map = _sdkworkAsMap(json['icon']);
        if (map == null) {
          throw FormatException('AdminSiteSettingsResponse.icon is required');
        }
        return MediaResource.fromJson(map);
      })(),
      icpRecordNumber: (() {
        final value = json['icpRecordNumber']?.toString();
        if (value == null) {
          throw FormatException('AdminSiteSettingsResponse.icpRecordNumber is required');
        }
        return value;
      })(),
      icpRecordUrl: (() {
        final value = json['icpRecordUrl']?.toString();
        if (value == null) {
          throw FormatException('AdminSiteSettingsResponse.icpRecordUrl is required');
        }
        return value;
      })(),
      logo: (() {
        final map = _sdkworkAsMap(json['logo']);
        if (map == null) {
          throw FormatException('AdminSiteSettingsResponse.logo is required');
        }
        return MediaResource.fromJson(map);
      })(),
      officialAccountQrCode: (() {
        final map = _sdkworkAsMap(json['officialAccountQrCode']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      officialAccountQrCodeEnabled: json['officialAccountQrCodeEnabled'] is bool ? json['officialAccountQrCodeEnabled'] : null,
      policeRecordNumber: (() {
        final value = json['policeRecordNumber']?.toString();
        if (value == null) {
          throw FormatException('AdminSiteSettingsResponse.policeRecordNumber is required');
        }
        return value;
      })(),
      policeRecordUrl: (() {
        final value = json['policeRecordUrl']?.toString();
        if (value == null) {
          throw FormatException('AdminSiteSettingsResponse.policeRecordUrl is required');
        }
        return value;
      })(),
      privacyUrl: (() {
        final value = json['privacyUrl']?.toString();
        if (value == null) {
          throw FormatException('AdminSiteSettingsResponse.privacyUrl is required');
        }
        return value;
      })(),
      seoDescription: (() {
        final value = json['seoDescription']?.toString();
        if (value == null) {
          throw FormatException('AdminSiteSettingsResponse.seoDescription is required');
        }
        return value;
      })(),
      seoDescriptionI18n: (() {
        final map = _sdkworkAsMap(json['seoDescriptionI18n']);
        if (map == null) {
          throw FormatException('AdminSiteSettingsResponse.seoDescriptionI18n is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      seoTitle: (() {
        final value = json['seoTitle']?.toString();
        if (value == null) {
          throw FormatException('AdminSiteSettingsResponse.seoTitle is required');
        }
        return value;
      })(),
      seoTitleI18n: (() {
        final map = _sdkworkAsMap(json['seoTitleI18n']);
        if (map == null) {
          throw FormatException('AdminSiteSettingsResponse.seoTitleI18n is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      shortName: (() {
        final value = json['shortName']?.toString();
        if (value == null) {
          throw FormatException('AdminSiteSettingsResponse.shortName is required');
        }
        return value;
      })(),
      shortNameI18n: (() {
        final map = _sdkworkAsMap(json['shortNameI18n']);
        if (map == null) {
          throw FormatException('AdminSiteSettingsResponse.shortNameI18n is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      siteName: (() {
        final value = json['siteName']?.toString();
        if (value == null) {
          throw FormatException('AdminSiteSettingsResponse.siteName is required');
        }
        return value;
      })(),
      siteNameI18n: (() {
        final map = _sdkworkAsMap(json['siteNameI18n']);
        if (map == null) {
          throw FormatException('AdminSiteSettingsResponse.siteNameI18n is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      supportUrl: (() {
        final value = json['supportUrl']?.toString();
        if (value == null) {
          throw FormatException('AdminSiteSettingsResponse.supportUrl is required');
        }
        return value;
      })(),
      termsUrl: (() {
        final value = json['termsUrl']?.toString();
        if (value == null) {
          throw FormatException('AdminSiteSettingsResponse.termsUrl is required');
        }
        return value;
      })(),
      videoChannelQrCode: (() {
        final map = _sdkworkAsMap(json['videoChannelQrCode']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      videoChannelQrCodeEnabled: json['videoChannelQrCodeEnabled'] is bool ? json['videoChannelQrCodeEnabled'] : null
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accentColor': accentColor,
      'adminModules': adminModules,
      'brandColor': brandColor,
      'communityGroupQrCode': communityGroupQrCode?.toJson(),
      'communityGroupQrCodeEnabled': communityGroupQrCodeEnabled,
      'customCss': customCss,
      'description': description,
      'descriptionI18n': descriptionI18n.map((key, item) => MapEntry(key, item)),
      'docsUrl': docsUrl,
      'douyinQrCode': douyinQrCode?.toJson(),
      'douyinQrCodeEnabled': douyinQrCodeEnabled,
      'downloads': downloads.map((key, item) => MapEntry(key, item)),
      'favicon': favicon.toJson(),
      'footerBrandEnabled': footerBrandEnabled,
      'footerCompanyLinksEnabled': footerCompanyLinksEnabled,
      'footerCopyright': footerCopyright,
      'footerCopyrightI18n': footerCopyrightI18n.map((key, item) => MapEntry(key, item)),
      'footerLegalEnabled': footerLegalEnabled,
      'footerNewsletterEnabled': footerNewsletterEnabled,
      'footerProductLinksEnabled': footerProductLinksEnabled,
      'footerQrCodesEnabled': footerQrCodesEnabled,
      'footerResourceLinksEnabled': footerResourceLinksEnabled,
      'footerSocialBilibiliEnabled': footerSocialBilibiliEnabled,
      'footerSocialBilibiliUrl': footerSocialBilibiliUrl,
      'footerSocialDiscordEnabled': footerSocialDiscordEnabled,
      'footerSocialDiscordUrl': footerSocialDiscordUrl,
      'footerSocialDouyinEnabled': footerSocialDouyinEnabled,
      'footerSocialDouyinUrl': footerSocialDouyinUrl,
      'footerSocialEmailEnabled': footerSocialEmailEnabled,
      'footerSocialEmailUrl': footerSocialEmailUrl,
      'footerSocialEnabled': footerSocialEnabled,
      'footerSocialGithubEnabled': footerSocialGithubEnabled,
      'footerSocialGithubUrl': footerSocialGithubUrl,
      'footerSocialLinkedinEnabled': footerSocialLinkedinEnabled,
      'footerSocialLinkedinUrl': footerSocialLinkedinUrl,
      'footerSocialTelegramEnabled': footerSocialTelegramEnabled,
      'footerSocialTelegramUrl': footerSocialTelegramUrl,
      'footerSocialTwitterEnabled': footerSocialTwitterEnabled,
      'footerSocialTwitterUrl': footerSocialTwitterUrl,
      'footerSocialWeiboEnabled': footerSocialWeiboEnabled,
      'footerSocialWeiboUrl': footerSocialWeiboUrl,
      'footerSocialXiaohongshuEnabled': footerSocialXiaohongshuEnabled,
      'footerSocialXiaohongshuUrl': footerSocialXiaohongshuUrl,
      'footerSocialYoutubeEnabled': footerSocialYoutubeEnabled,
      'footerSocialYoutubeUrl': footerSocialYoutubeUrl,
      'footerSocialZhihuEnabled': footerSocialZhihuEnabled,
      'footerSocialZhihuUrl': footerSocialZhihuUrl,
      'homepage': homepage.map((key, item) => MapEntry(key, item)),
      'icon': icon.toJson(),
      'icpRecordNumber': icpRecordNumber,
      'icpRecordUrl': icpRecordUrl,
      'logo': logo.toJson(),
      'officialAccountQrCode': officialAccountQrCode?.toJson(),
      'officialAccountQrCodeEnabled': officialAccountQrCodeEnabled,
      'policeRecordNumber': policeRecordNumber,
      'policeRecordUrl': policeRecordUrl,
      'privacyUrl': privacyUrl,
      'seoDescription': seoDescription,
      'seoDescriptionI18n': seoDescriptionI18n.map((key, item) => MapEntry(key, item)),
      'seoTitle': seoTitle,
      'seoTitleI18n': seoTitleI18n.map((key, item) => MapEntry(key, item)),
      'shortName': shortName,
      'shortNameI18n': shortNameI18n.map((key, item) => MapEntry(key, item)),
      'siteName': siteName,
      'siteNameI18n': siteNameI18n.map((key, item) => MapEntry(key, item)),
      'supportUrl': supportUrl,
      'termsUrl': termsUrl,
      'videoChannelQrCode': videoChannelQrCode?.toJson(),
      'videoChannelQrCodeEnabled': videoChannelQrCodeEnabled,
    };
  }
}

class AdminSiteSettingsUpdateRequest {
  final String? accentColor;
  final Map<String, dynamic>? adminModules;
  final String? brandColor;
  final MediaResource? communityGroupQrCode;
  final bool? communityGroupQrCodeEnabled;
  final String? customCss;
  final String? description;
  final Map<String, String>? descriptionI18n;
  final String? docsUrl;
  final MediaResource? douyinQrCode;
  final bool? douyinQrCodeEnabled;
  final Map<String, dynamic>? downloads;
  final MediaResource? favicon;
  final bool? footerBrandEnabled;
  final bool? footerCompanyLinksEnabled;
  final String? footerCopyright;
  final Map<String, String>? footerCopyrightI18n;
  final bool? footerLegalEnabled;
  final bool? footerNewsletterEnabled;
  final bool? footerProductLinksEnabled;
  final bool? footerQrCodesEnabled;
  final bool? footerResourceLinksEnabled;
  final bool? footerSocialBilibiliEnabled;
  final String? footerSocialBilibiliUrl;
  final bool? footerSocialDiscordEnabled;
  final String? footerSocialDiscordUrl;
  final bool? footerSocialDouyinEnabled;
  final String? footerSocialDouyinUrl;
  final bool? footerSocialEmailEnabled;
  final String? footerSocialEmailUrl;
  final bool? footerSocialEnabled;
  final bool? footerSocialGithubEnabled;
  final String? footerSocialGithubUrl;
  final bool? footerSocialLinkedinEnabled;
  final String? footerSocialLinkedinUrl;
  final bool? footerSocialTelegramEnabled;
  final String? footerSocialTelegramUrl;
  final bool? footerSocialTwitterEnabled;
  final String? footerSocialTwitterUrl;
  final bool? footerSocialWeiboEnabled;
  final String? footerSocialWeiboUrl;
  final bool? footerSocialXiaohongshuEnabled;
  final String? footerSocialXiaohongshuUrl;
  final bool? footerSocialYoutubeEnabled;
  final String? footerSocialYoutubeUrl;
  final bool? footerSocialZhihuEnabled;
  final String? footerSocialZhihuUrl;
  final Map<String, dynamic>? homepage;
  final MediaResource? icon;
  final String? icpRecordNumber;
  final String? icpRecordUrl;
  final MediaResource? logo;
  final MediaResource? officialAccountQrCode;
  final bool? officialAccountQrCodeEnabled;
  final String? policeRecordNumber;
  final String? policeRecordUrl;
  final String? privacyUrl;
  final String? seoDescription;
  final Map<String, String>? seoDescriptionI18n;
  final String? seoTitle;
  final Map<String, String>? seoTitleI18n;
  final String? shortName;
  final Map<String, String>? shortNameI18n;
  final String? siteName;
  final Map<String, String>? siteNameI18n;
  final String? supportUrl;
  final String? termsUrl;
  final MediaResource? videoChannelQrCode;
  final bool? videoChannelQrCodeEnabled;

  AdminSiteSettingsUpdateRequest({
    this.accentColor,
    this.adminModules,
    this.brandColor,
    this.communityGroupQrCode,
    this.communityGroupQrCodeEnabled,
    this.customCss,
    this.description,
    this.descriptionI18n,
    this.docsUrl,
    this.douyinQrCode,
    this.douyinQrCodeEnabled,
    this.downloads,
    this.favicon,
    this.footerBrandEnabled,
    this.footerCompanyLinksEnabled,
    this.footerCopyright,
    this.footerCopyrightI18n,
    this.footerLegalEnabled,
    this.footerNewsletterEnabled,
    this.footerProductLinksEnabled,
    this.footerQrCodesEnabled,
    this.footerResourceLinksEnabled,
    this.footerSocialBilibiliEnabled,
    this.footerSocialBilibiliUrl,
    this.footerSocialDiscordEnabled,
    this.footerSocialDiscordUrl,
    this.footerSocialDouyinEnabled,
    this.footerSocialDouyinUrl,
    this.footerSocialEmailEnabled,
    this.footerSocialEmailUrl,
    this.footerSocialEnabled,
    this.footerSocialGithubEnabled,
    this.footerSocialGithubUrl,
    this.footerSocialLinkedinEnabled,
    this.footerSocialLinkedinUrl,
    this.footerSocialTelegramEnabled,
    this.footerSocialTelegramUrl,
    this.footerSocialTwitterEnabled,
    this.footerSocialTwitterUrl,
    this.footerSocialWeiboEnabled,
    this.footerSocialWeiboUrl,
    this.footerSocialXiaohongshuEnabled,
    this.footerSocialXiaohongshuUrl,
    this.footerSocialYoutubeEnabled,
    this.footerSocialYoutubeUrl,
    this.footerSocialZhihuEnabled,
    this.footerSocialZhihuUrl,
    this.homepage,
    this.icon,
    this.icpRecordNumber,
    this.icpRecordUrl,
    this.logo,
    this.officialAccountQrCode,
    this.officialAccountQrCodeEnabled,
    this.policeRecordNumber,
    this.policeRecordUrl,
    this.privacyUrl,
    this.seoDescription,
    this.seoDescriptionI18n,
    this.seoTitle,
    this.seoTitleI18n,
    this.shortName,
    this.shortNameI18n,
    this.siteName,
    this.siteNameI18n,
    this.supportUrl,
    this.termsUrl,
    this.videoChannelQrCode,
    this.videoChannelQrCodeEnabled
  });

  factory AdminSiteSettingsUpdateRequest.fromJson(Map<String, dynamic> json) {
    return AdminSiteSettingsUpdateRequest(
      accentColor: json['accentColor']?.toString(),
      adminModules: _sdkworkAsMap(json['adminModules']),
      brandColor: json['brandColor']?.toString(),
      communityGroupQrCode: (() {
        final map = _sdkworkAsMap(json['communityGroupQrCode']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      communityGroupQrCodeEnabled: json['communityGroupQrCodeEnabled'] is bool ? json['communityGroupQrCodeEnabled'] : null,
      customCss: json['customCss']?.toString(),
      description: json['description']?.toString(),
      descriptionI18n: (() {
        final map = _sdkworkAsMap(json['descriptionI18n']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      docsUrl: json['docsUrl']?.toString(),
      douyinQrCode: (() {
        final map = _sdkworkAsMap(json['douyinQrCode']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      douyinQrCodeEnabled: json['douyinQrCodeEnabled'] is bool ? json['douyinQrCodeEnabled'] : null,
      downloads: (() {
        final map = _sdkworkAsMap(json['downloads']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      favicon: (() {
        final map = _sdkworkAsMap(json['favicon']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      footerBrandEnabled: json['footerBrandEnabled'] is bool ? json['footerBrandEnabled'] : null,
      footerCompanyLinksEnabled: json['footerCompanyLinksEnabled'] is bool ? json['footerCompanyLinksEnabled'] : null,
      footerCopyright: json['footerCopyright']?.toString(),
      footerCopyrightI18n: (() {
        final map = _sdkworkAsMap(json['footerCopyrightI18n']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      footerLegalEnabled: json['footerLegalEnabled'] is bool ? json['footerLegalEnabled'] : null,
      footerNewsletterEnabled: json['footerNewsletterEnabled'] is bool ? json['footerNewsletterEnabled'] : null,
      footerProductLinksEnabled: json['footerProductLinksEnabled'] is bool ? json['footerProductLinksEnabled'] : null,
      footerQrCodesEnabled: json['footerQrCodesEnabled'] is bool ? json['footerQrCodesEnabled'] : null,
      footerResourceLinksEnabled: json['footerResourceLinksEnabled'] is bool ? json['footerResourceLinksEnabled'] : null,
      footerSocialBilibiliEnabled: json['footerSocialBilibiliEnabled'] is bool ? json['footerSocialBilibiliEnabled'] : null,
      footerSocialBilibiliUrl: json['footerSocialBilibiliUrl']?.toString(),
      footerSocialDiscordEnabled: json['footerSocialDiscordEnabled'] is bool ? json['footerSocialDiscordEnabled'] : null,
      footerSocialDiscordUrl: json['footerSocialDiscordUrl']?.toString(),
      footerSocialDouyinEnabled: json['footerSocialDouyinEnabled'] is bool ? json['footerSocialDouyinEnabled'] : null,
      footerSocialDouyinUrl: json['footerSocialDouyinUrl']?.toString(),
      footerSocialEmailEnabled: json['footerSocialEmailEnabled'] is bool ? json['footerSocialEmailEnabled'] : null,
      footerSocialEmailUrl: json['footerSocialEmailUrl']?.toString(),
      footerSocialEnabled: json['footerSocialEnabled'] is bool ? json['footerSocialEnabled'] : null,
      footerSocialGithubEnabled: json['footerSocialGithubEnabled'] is bool ? json['footerSocialGithubEnabled'] : null,
      footerSocialGithubUrl: json['footerSocialGithubUrl']?.toString(),
      footerSocialLinkedinEnabled: json['footerSocialLinkedinEnabled'] is bool ? json['footerSocialLinkedinEnabled'] : null,
      footerSocialLinkedinUrl: json['footerSocialLinkedinUrl']?.toString(),
      footerSocialTelegramEnabled: json['footerSocialTelegramEnabled'] is bool ? json['footerSocialTelegramEnabled'] : null,
      footerSocialTelegramUrl: json['footerSocialTelegramUrl']?.toString(),
      footerSocialTwitterEnabled: json['footerSocialTwitterEnabled'] is bool ? json['footerSocialTwitterEnabled'] : null,
      footerSocialTwitterUrl: json['footerSocialTwitterUrl']?.toString(),
      footerSocialWeiboEnabled: json['footerSocialWeiboEnabled'] is bool ? json['footerSocialWeiboEnabled'] : null,
      footerSocialWeiboUrl: json['footerSocialWeiboUrl']?.toString(),
      footerSocialXiaohongshuEnabled: json['footerSocialXiaohongshuEnabled'] is bool ? json['footerSocialXiaohongshuEnabled'] : null,
      footerSocialXiaohongshuUrl: json['footerSocialXiaohongshuUrl']?.toString(),
      footerSocialYoutubeEnabled: json['footerSocialYoutubeEnabled'] is bool ? json['footerSocialYoutubeEnabled'] : null,
      footerSocialYoutubeUrl: json['footerSocialYoutubeUrl']?.toString(),
      footerSocialZhihuEnabled: json['footerSocialZhihuEnabled'] is bool ? json['footerSocialZhihuEnabled'] : null,
      footerSocialZhihuUrl: json['footerSocialZhihuUrl']?.toString(),
      homepage: (() {
        final map = _sdkworkAsMap(json['homepage']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      icon: (() {
        final map = _sdkworkAsMap(json['icon']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      icpRecordNumber: json['icpRecordNumber']?.toString(),
      icpRecordUrl: json['icpRecordUrl']?.toString(),
      logo: (() {
        final map = _sdkworkAsMap(json['logo']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      officialAccountQrCode: (() {
        final map = _sdkworkAsMap(json['officialAccountQrCode']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      officialAccountQrCodeEnabled: json['officialAccountQrCodeEnabled'] is bool ? json['officialAccountQrCodeEnabled'] : null,
      policeRecordNumber: json['policeRecordNumber']?.toString(),
      policeRecordUrl: json['policeRecordUrl']?.toString(),
      privacyUrl: json['privacyUrl']?.toString(),
      seoDescription: json['seoDescription']?.toString(),
      seoDescriptionI18n: (() {
        final map = _sdkworkAsMap(json['seoDescriptionI18n']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      seoTitle: json['seoTitle']?.toString(),
      seoTitleI18n: (() {
        final map = _sdkworkAsMap(json['seoTitleI18n']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      shortName: json['shortName']?.toString(),
      shortNameI18n: (() {
        final map = _sdkworkAsMap(json['shortNameI18n']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      siteName: json['siteName']?.toString(),
      siteNameI18n: (() {
        final map = _sdkworkAsMap(json['siteNameI18n']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      supportUrl: json['supportUrl']?.toString(),
      termsUrl: json['termsUrl']?.toString(),
      videoChannelQrCode: (() {
        final map = _sdkworkAsMap(json['videoChannelQrCode']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      videoChannelQrCodeEnabled: json['videoChannelQrCodeEnabled'] is bool ? json['videoChannelQrCodeEnabled'] : null
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accentColor': accentColor,
      'adminModules': adminModules,
      'brandColor': brandColor,
      'communityGroupQrCode': communityGroupQrCode?.toJson(),
      'communityGroupQrCodeEnabled': communityGroupQrCodeEnabled,
      'customCss': customCss,
      'description': description,
      'descriptionI18n': descriptionI18n?.map((key, item) => MapEntry(key, item)),
      'docsUrl': docsUrl,
      'douyinQrCode': douyinQrCode?.toJson(),
      'douyinQrCodeEnabled': douyinQrCodeEnabled,
      'downloads': downloads?.map((key, item) => MapEntry(key, item)),
      'favicon': favicon?.toJson(),
      'footerBrandEnabled': footerBrandEnabled,
      'footerCompanyLinksEnabled': footerCompanyLinksEnabled,
      'footerCopyright': footerCopyright,
      'footerCopyrightI18n': footerCopyrightI18n?.map((key, item) => MapEntry(key, item)),
      'footerLegalEnabled': footerLegalEnabled,
      'footerNewsletterEnabled': footerNewsletterEnabled,
      'footerProductLinksEnabled': footerProductLinksEnabled,
      'footerQrCodesEnabled': footerQrCodesEnabled,
      'footerResourceLinksEnabled': footerResourceLinksEnabled,
      'footerSocialBilibiliEnabled': footerSocialBilibiliEnabled,
      'footerSocialBilibiliUrl': footerSocialBilibiliUrl,
      'footerSocialDiscordEnabled': footerSocialDiscordEnabled,
      'footerSocialDiscordUrl': footerSocialDiscordUrl,
      'footerSocialDouyinEnabled': footerSocialDouyinEnabled,
      'footerSocialDouyinUrl': footerSocialDouyinUrl,
      'footerSocialEmailEnabled': footerSocialEmailEnabled,
      'footerSocialEmailUrl': footerSocialEmailUrl,
      'footerSocialEnabled': footerSocialEnabled,
      'footerSocialGithubEnabled': footerSocialGithubEnabled,
      'footerSocialGithubUrl': footerSocialGithubUrl,
      'footerSocialLinkedinEnabled': footerSocialLinkedinEnabled,
      'footerSocialLinkedinUrl': footerSocialLinkedinUrl,
      'footerSocialTelegramEnabled': footerSocialTelegramEnabled,
      'footerSocialTelegramUrl': footerSocialTelegramUrl,
      'footerSocialTwitterEnabled': footerSocialTwitterEnabled,
      'footerSocialTwitterUrl': footerSocialTwitterUrl,
      'footerSocialWeiboEnabled': footerSocialWeiboEnabled,
      'footerSocialWeiboUrl': footerSocialWeiboUrl,
      'footerSocialXiaohongshuEnabled': footerSocialXiaohongshuEnabled,
      'footerSocialXiaohongshuUrl': footerSocialXiaohongshuUrl,
      'footerSocialYoutubeEnabled': footerSocialYoutubeEnabled,
      'footerSocialYoutubeUrl': footerSocialYoutubeUrl,
      'footerSocialZhihuEnabled': footerSocialZhihuEnabled,
      'footerSocialZhihuUrl': footerSocialZhihuUrl,
      'homepage': homepage?.map((key, item) => MapEntry(key, item)),
      'icon': icon?.toJson(),
      'icpRecordNumber': icpRecordNumber,
      'icpRecordUrl': icpRecordUrl,
      'logo': logo?.toJson(),
      'officialAccountQrCode': officialAccountQrCode?.toJson(),
      'officialAccountQrCodeEnabled': officialAccountQrCodeEnabled,
      'policeRecordNumber': policeRecordNumber,
      'policeRecordUrl': policeRecordUrl,
      'privacyUrl': privacyUrl,
      'seoDescription': seoDescription,
      'seoDescriptionI18n': seoDescriptionI18n?.map((key, item) => MapEntry(key, item)),
      'seoTitle': seoTitle,
      'seoTitleI18n': seoTitleI18n?.map((key, item) => MapEntry(key, item)),
      'shortName': shortName,
      'shortNameI18n': shortNameI18n?.map((key, item) => MapEntry(key, item)),
      'siteName': siteName,
      'siteNameI18n': siteNameI18n?.map((key, item) => MapEntry(key, item)),
      'supportUrl': supportUrl,
      'termsUrl': termsUrl,
      'videoChannelQrCode': videoChannelQrCode?.toJson(),
      'videoChannelQrCodeEnabled': videoChannelQrCodeEnabled,
    };
  }
}

class AdminStorageDefaultBucket {
  final String bucketId;
  final String bucketName;
  final String id;
  final String logicalScope;
  final String providerCode;
  final String providerId;
  final String providerType;
  final String reason;
  final String region;
  final String status;
  final String updatedAt;

  AdminStorageDefaultBucket({
    required this.bucketId,
    required this.bucketName,
    required this.id,
    required this.logicalScope,
    required this.providerCode,
    required this.providerId,
    required this.providerType,
    required this.reason,
    required this.region,
    required this.status,
    required this.updatedAt
  });

  factory AdminStorageDefaultBucket.fromJson(Map<String, dynamic> json) {
    return AdminStorageDefaultBucket(
      bucketId: (() {
        final value = json['bucketId']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageDefaultBucket.bucketId is required');
        }
        return value;
      })(),
      bucketName: (() {
        final value = json['bucketName']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageDefaultBucket.bucketName is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageDefaultBucket.id is required');
        }
        return value;
      })(),
      logicalScope: (() {
        final value = json['logicalScope']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageDefaultBucket.logicalScope is required');
        }
        return value;
      })(),
      providerCode: (() {
        final value = json['providerCode']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageDefaultBucket.providerCode is required');
        }
        return value;
      })(),
      providerId: (() {
        final value = json['providerId']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageDefaultBucket.providerId is required');
        }
        return value;
      })(),
      providerType: (() {
        final value = json['providerType']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageDefaultBucket.providerType is required');
        }
        return value;
      })(),
      reason: (() {
        final value = json['reason']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageDefaultBucket.reason is required');
        }
        return value;
      })(),
      region: (() {
        final value = json['region']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageDefaultBucket.region is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageDefaultBucket.status is required');
        }
        return value;
      })(),
      updatedAt: (() {
        final value = json['updatedAt']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageDefaultBucket.updatedAt is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'bucketId': bucketId,
      'bucketName': bucketName,
      'id': id,
      'logicalScope': logicalScope,
      'providerCode': providerCode,
      'providerId': providerId,
      'providerType': providerType,
      'reason': reason,
      'region': region,
      'status': status,
      'updatedAt': updatedAt,
    };
  }
}

class AdminStorageDefaultBucketListResponse {
  final List<AdminStorageDefaultBucket> items;
  final PageInfo pageInfo;

  AdminStorageDefaultBucketListResponse({
    required this.items,
    required this.pageInfo
  });

  factory AdminStorageDefaultBucketListResponse.fromJson(Map<String, dynamic> json) {
    return AdminStorageDefaultBucketListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AdminStorageDefaultBucketListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminStorageDefaultBucket.fromJson(map);
      })())
            .whereType<AdminStorageDefaultBucket>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('AdminStorageDefaultBucketListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class AdminStorageDefaultBucketUpdateRequest {
  final String bucketId;
  final String reason;

  AdminStorageDefaultBucketUpdateRequest({
    required this.bucketId,
    required this.reason
  });

  factory AdminStorageDefaultBucketUpdateRequest.fromJson(Map<String, dynamic> json) {
    return AdminStorageDefaultBucketUpdateRequest(
      bucketId: (() {
        final value = json['bucketId']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageDefaultBucketUpdateRequest.bucketId is required');
        }
        return value;
      })(),
      reason: (() {
        final value = json['reason']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageDefaultBucketUpdateRequest.reason is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'bucketId': bucketId,
      'reason': reason,
    };
  }
}

class AdminStorageGarbageCollectionCreateRequest {
  final Map<String, dynamic>? criteria;
  final bool? dryRun;
  final String? dryRunSample;
  final String? jobType;
  final String? retentionWindow;
  final String? target;

  AdminStorageGarbageCollectionCreateRequest({
    this.criteria,
    this.dryRun,
    this.dryRunSample,
    this.jobType,
    this.retentionWindow,
    this.target
  });

  factory AdminStorageGarbageCollectionCreateRequest.fromJson(Map<String, dynamic> json) {
    return AdminStorageGarbageCollectionCreateRequest(
      criteria: (() {
        final map = _sdkworkAsMap(json['criteria']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      dryRun: json['dryRun'] is bool ? json['dryRun'] : null,
      dryRunSample: json['dryRunSample']?.toString(),
      jobType: json['jobType']?.toString(),
      retentionWindow: json['retentionWindow']?.toString(),
      target: json['target']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'criteria': criteria?.map((key, item) => MapEntry(key, item)),
      'dryRun': dryRun,
      'dryRunSample': dryRunSample,
      'jobType': jobType,
      'retentionWindow': retentionWindow,
      'target': target,
    };
  }
}

class AdminStorageGarbageCollectionJob {
  final String candidateCount;
  final String completedAt;
  final String createdAt;
  final bool dryRun;
  final String id;
  final String jobId;
  final String jobType;
  final String retention;
  final String status;
  final String target;

  AdminStorageGarbageCollectionJob({
    required this.candidateCount,
    required this.completedAt,
    required this.createdAt,
    required this.dryRun,
    required this.id,
    required this.jobId,
    required this.jobType,
    required this.retention,
    required this.status,
    required this.target
  });

  factory AdminStorageGarbageCollectionJob.fromJson(Map<String, dynamic> json) {
    return AdminStorageGarbageCollectionJob(
      candidateCount: (() {
        final value = json['candidateCount']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageGarbageCollectionJob.candidateCount is required');
        }
        return value;
      })(),
      completedAt: (() {
        final value = json['completedAt']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageGarbageCollectionJob.completedAt is required');
        }
        return value;
      })(),
      createdAt: (() {
        final value = json['createdAt']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageGarbageCollectionJob.createdAt is required');
        }
        return value;
      })(),
      dryRun: (() {
        final value = json['dryRun'];
        if (value is! bool) {
          throw FormatException('AdminStorageGarbageCollectionJob.dryRun is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageGarbageCollectionJob.id is required');
        }
        return value;
      })(),
      jobId: (() {
        final value = json['jobId']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageGarbageCollectionJob.jobId is required');
        }
        return value;
      })(),
      jobType: (() {
        final value = json['jobType']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageGarbageCollectionJob.jobType is required');
        }
        return value;
      })(),
      retention: (() {
        final value = json['retention']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageGarbageCollectionJob.retention is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageGarbageCollectionJob.status is required');
        }
        return value;
      })(),
      target: (() {
        final value = json['target']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageGarbageCollectionJob.target is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'candidateCount': candidateCount,
      'completedAt': completedAt,
      'createdAt': createdAt,
      'dryRun': dryRun,
      'id': id,
      'jobId': jobId,
      'jobType': jobType,
      'retention': retention,
      'status': status,
      'target': target,
    };
  }
}

class AdminStorageGarbageCollectionJobListResponse {
  final List<AdminStorageGarbageCollectionJob> items;
  final PageInfo pageInfo;

  AdminStorageGarbageCollectionJobListResponse({
    required this.items,
    required this.pageInfo
  });

  factory AdminStorageGarbageCollectionJobListResponse.fromJson(Map<String, dynamic> json) {
    return AdminStorageGarbageCollectionJobListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AdminStorageGarbageCollectionJobListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminStorageGarbageCollectionJob.fromJson(map);
      })())
            .whereType<AdminStorageGarbageCollectionJob>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('AdminStorageGarbageCollectionJobListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class AdminStorageQuotaCreateRequest {
  final String? enforcement;
  final String quotaLimitBytes;
  final String scopeId;
  final String scopeType;
  final String? singleFileLimitBytes;

  AdminStorageQuotaCreateRequest({
    this.enforcement,
    required this.quotaLimitBytes,
    required this.scopeId,
    required this.scopeType,
    this.singleFileLimitBytes
  });

  factory AdminStorageQuotaCreateRequest.fromJson(Map<String, dynamic> json) {
    return AdminStorageQuotaCreateRequest(
      enforcement: json['enforcement']?.toString(),
      quotaLimitBytes: (() {
        final value = json['quotaLimitBytes']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageQuotaCreateRequest.quotaLimitBytes is required');
        }
        return value;
      })(),
      scopeId: (() {
        final value = json['scopeId']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageQuotaCreateRequest.scopeId is required');
        }
        return value;
      })(),
      scopeType: (() {
        final value = json['scopeType']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageQuotaCreateRequest.scopeType is required');
        }
        return value;
      })(),
      singleFileLimitBytes: json['singleFileLimitBytes']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'enforcement': enforcement,
      'quotaLimitBytes': quotaLimitBytes,
      'scopeId': scopeId,
      'scopeType': scopeType,
      'singleFileLimitBytes': singleFileLimitBytes,
    };
  }
}

class AdminStorageQuotaPolicy {
  final String createdAt;
  final String enforcement;
  final String id;
  final String quotaLimitBytes;
  final String scopeId;
  final String scopeType;
  final String singleFileLimitBytes;
  final String status;
  final String updatedAt;
  final String usedBytes;

  AdminStorageQuotaPolicy({
    required this.createdAt,
    required this.enforcement,
    required this.id,
    required this.quotaLimitBytes,
    required this.scopeId,
    required this.scopeType,
    required this.singleFileLimitBytes,
    required this.status,
    required this.updatedAt,
    required this.usedBytes
  });

  factory AdminStorageQuotaPolicy.fromJson(Map<String, dynamic> json) {
    return AdminStorageQuotaPolicy(
      createdAt: (() {
        final value = json['createdAt']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageQuotaPolicy.createdAt is required');
        }
        return value;
      })(),
      enforcement: (() {
        final value = json['enforcement']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageQuotaPolicy.enforcement is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageQuotaPolicy.id is required');
        }
        return value;
      })(),
      quotaLimitBytes: (() {
        final value = json['quotaLimitBytes']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageQuotaPolicy.quotaLimitBytes is required');
        }
        return value;
      })(),
      scopeId: (() {
        final value = json['scopeId']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageQuotaPolicy.scopeId is required');
        }
        return value;
      })(),
      scopeType: (() {
        final value = json['scopeType']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageQuotaPolicy.scopeType is required');
        }
        return value;
      })(),
      singleFileLimitBytes: (() {
        final value = json['singleFileLimitBytes']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageQuotaPolicy.singleFileLimitBytes is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageQuotaPolicy.status is required');
        }
        return value;
      })(),
      updatedAt: (() {
        final value = json['updatedAt']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageQuotaPolicy.updatedAt is required');
        }
        return value;
      })(),
      usedBytes: (() {
        final value = json['usedBytes']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageQuotaPolicy.usedBytes is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'createdAt': createdAt,
      'enforcement': enforcement,
      'id': id,
      'quotaLimitBytes': quotaLimitBytes,
      'scopeId': scopeId,
      'scopeType': scopeType,
      'singleFileLimitBytes': singleFileLimitBytes,
      'status': status,
      'updatedAt': updatedAt,
      'usedBytes': usedBytes,
    };
  }
}

class AdminStorageQuotaPolicyListResponse {
  final List<AdminStorageQuotaPolicy> items;
  final PageInfo pageInfo;

  AdminStorageQuotaPolicyListResponse({
    required this.items,
    required this.pageInfo
  });

  factory AdminStorageQuotaPolicyListResponse.fromJson(Map<String, dynamic> json) {
    return AdminStorageQuotaPolicyListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AdminStorageQuotaPolicyListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminStorageQuotaPolicy.fromJson(map);
      })())
            .whereType<AdminStorageQuotaPolicy>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('AdminStorageQuotaPolicyListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class AdminStorageReconciliationCreateRequest {
  final String? bucketId;
  final bool? dryRun;
  final String? providerId;
  final String? reason;
  final String? runType;

  AdminStorageReconciliationCreateRequest({
    this.bucketId,
    this.dryRun,
    this.providerId,
    this.reason,
    this.runType
  });

  factory AdminStorageReconciliationCreateRequest.fromJson(Map<String, dynamic> json) {
    return AdminStorageReconciliationCreateRequest(
      bucketId: json['bucketId']?.toString(),
      dryRun: json['dryRun'] is bool ? json['dryRun'] : null,
      providerId: json['providerId']?.toString(),
      reason: json['reason']?.toString(),
      runType: json['runType']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'bucketId': bucketId,
      'dryRun': dryRun,
      'providerId': providerId,
      'reason': reason,
      'runType': runType,
    };
  }
}

class AdminStorageReconciliationRun {
  final String bucketId;
  final String bucketName;
  final String completedAt;
  final bool dryRun;
  final String id;
  final String issueCount;
  final String issues;
  final String providerCode;
  final String providerId;
  final String runId;
  final String runType;
  final String scope;
  final String startedAt;
  final String status;

  AdminStorageReconciliationRun({
    required this.bucketId,
    required this.bucketName,
    required this.completedAt,
    required this.dryRun,
    required this.id,
    required this.issueCount,
    required this.issues,
    required this.providerCode,
    required this.providerId,
    required this.runId,
    required this.runType,
    required this.scope,
    required this.startedAt,
    required this.status
  });

  factory AdminStorageReconciliationRun.fromJson(Map<String, dynamic> json) {
    return AdminStorageReconciliationRun(
      bucketId: (() {
        final value = json['bucketId']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageReconciliationRun.bucketId is required');
        }
        return value;
      })(),
      bucketName: (() {
        final value = json['bucketName']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageReconciliationRun.bucketName is required');
        }
        return value;
      })(),
      completedAt: (() {
        final value = json['completedAt']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageReconciliationRun.completedAt is required');
        }
        return value;
      })(),
      dryRun: (() {
        final value = json['dryRun'];
        if (value is! bool) {
          throw FormatException('AdminStorageReconciliationRun.dryRun is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageReconciliationRun.id is required');
        }
        return value;
      })(),
      issueCount: (() {
        final value = json['issueCount']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageReconciliationRun.issueCount is required');
        }
        return value;
      })(),
      issues: (() {
        final value = json['issues']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageReconciliationRun.issues is required');
        }
        return value;
      })(),
      providerCode: (() {
        final value = json['providerCode']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageReconciliationRun.providerCode is required');
        }
        return value;
      })(),
      providerId: (() {
        final value = json['providerId']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageReconciliationRun.providerId is required');
        }
        return value;
      })(),
      runId: (() {
        final value = json['runId']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageReconciliationRun.runId is required');
        }
        return value;
      })(),
      runType: (() {
        final value = json['runType']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageReconciliationRun.runType is required');
        }
        return value;
      })(),
      scope: (() {
        final value = json['scope']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageReconciliationRun.scope is required');
        }
        return value;
      })(),
      startedAt: (() {
        final value = json['startedAt']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageReconciliationRun.startedAt is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageReconciliationRun.status is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'bucketId': bucketId,
      'bucketName': bucketName,
      'completedAt': completedAt,
      'dryRun': dryRun,
      'id': id,
      'issueCount': issueCount,
      'issues': issues,
      'providerCode': providerCode,
      'providerId': providerId,
      'runId': runId,
      'runType': runType,
      'scope': scope,
      'startedAt': startedAt,
      'status': status,
    };
  }
}

class AdminStorageReconciliationRunListResponse {
  final List<AdminStorageReconciliationRun> items;
  final PageInfo pageInfo;

  AdminStorageReconciliationRunListResponse({
    required this.items,
    required this.pageInfo
  });

  factory AdminStorageReconciliationRunListResponse.fromJson(Map<String, dynamic> json) {
    return AdminStorageReconciliationRunListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AdminStorageReconciliationRunListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminStorageReconciliationRun.fromJson(map);
      })())
            .whereType<AdminStorageReconciliationRun>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('AdminStorageReconciliationRunListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class AdminStorageUsage {
  final String fileCount;
  final String id;
  final String reservedBytes;
  final String scope;
  final String scopeId;
  final String scopeType;
  final String snapshotAt;
  final String usedBytes;

  AdminStorageUsage({
    required this.fileCount,
    required this.id,
    required this.reservedBytes,
    required this.scope,
    required this.scopeId,
    required this.scopeType,
    required this.snapshotAt,
    required this.usedBytes
  });

  factory AdminStorageUsage.fromJson(Map<String, dynamic> json) {
    return AdminStorageUsage(
      fileCount: (() {
        final value = json['fileCount']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageUsage.fileCount is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageUsage.id is required');
        }
        return value;
      })(),
      reservedBytes: (() {
        final value = json['reservedBytes']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageUsage.reservedBytes is required');
        }
        return value;
      })(),
      scope: (() {
        final value = json['scope']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageUsage.scope is required');
        }
        return value;
      })(),
      scopeId: (() {
        final value = json['scopeId']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageUsage.scopeId is required');
        }
        return value;
      })(),
      scopeType: (() {
        final value = json['scopeType']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageUsage.scopeType is required');
        }
        return value;
      })(),
      snapshotAt: (() {
        final value = json['snapshotAt']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageUsage.snapshotAt is required');
        }
        return value;
      })(),
      usedBytes: (() {
        final value = json['usedBytes']?.toString();
        if (value == null) {
          throw FormatException('AdminStorageUsage.usedBytes is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'fileCount': fileCount,
      'id': id,
      'reservedBytes': reservedBytes,
      'scope': scope,
      'scopeId': scopeId,
      'scopeType': scopeType,
      'snapshotAt': snapshotAt,
      'usedBytes': usedBytes,
    };
  }
}

class AdminStorageUsageListResponse {
  final List<AdminStorageUsage> items;
  final PageInfo pageInfo;

  AdminStorageUsageListResponse({
    required this.items,
    required this.pageInfo
  });

  factory AdminStorageUsageListResponse.fromJson(Map<String, dynamic> json) {
    return AdminStorageUsageListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AdminStorageUsageListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminStorageUsage.fromJson(map);
      })())
            .whereType<AdminStorageUsage>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('AdminStorageUsageListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class AdminTokenLimitCreateRequest {
  final double burst;
  final String keyPrefix;
  final double rpd;
  final double rps;
  final String user;

  AdminTokenLimitCreateRequest({
    required this.burst,
    required this.keyPrefix,
    required this.rpd,
    required this.rps,
    required this.user
  });

  factory AdminTokenLimitCreateRequest.fromJson(Map<String, dynamic> json) {
    return AdminTokenLimitCreateRequest(
      burst: (() {
        final value = json['burst'];
        if (value is! num) {
          throw FormatException('AdminTokenLimitCreateRequest.burst is required');
        }
        return value.toDouble();
      })(),
      keyPrefix: (() {
        final value = json['keyPrefix']?.toString();
        if (value == null) {
          throw FormatException('AdminTokenLimitCreateRequest.keyPrefix is required');
        }
        return value;
      })(),
      rpd: (() {
        final value = json['rpd'];
        if (value is! num) {
          throw FormatException('AdminTokenLimitCreateRequest.rpd is required');
        }
        return value.toDouble();
      })(),
      rps: (() {
        final value = json['rps'];
        if (value is! num) {
          throw FormatException('AdminTokenLimitCreateRequest.rps is required');
        }
        return value.toDouble();
      })(),
      user: (() {
        final value = json['user']?.toString();
        if (value == null) {
          throw FormatException('AdminTokenLimitCreateRequest.user is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'burst': burst,
      'keyPrefix': keyPrefix,
      'rpd': rpd,
      'rps': rps,
      'user': user,
    };
  }
}

class AiCollection {
  final AiCollectionCapabilityCounts capabilityCounts;
  final String? categoryId;
  final String? categoryName;
  final String collectionKey;
  final String collectionKind;
  final String coverRef;
  final String createdAt;
  final String createdBy;
  final String description;
  final bool featured;
  final String iconRef;
  final String id;
  final String itemCount;
  final List<AiCollectionItem> items;
  final int? latestReleaseNo;
  final String name;
  final String ownerUserId;
  final String publishStatus;
  final String? publishedAt;
  final List<String> screenshotRefs;
  final int sortOrder;
  final String status;
  final String summary;
  final List<String> tags;
  final String updatedAt;
  final String updatedBy;
  final String visibility;

  AiCollection({
    required this.capabilityCounts,
    required this.categoryId,
    required this.categoryName,
    required this.collectionKey,
    required this.collectionKind,
    required this.coverRef,
    required this.createdAt,
    required this.createdBy,
    required this.description,
    required this.featured,
    required this.iconRef,
    required this.id,
    required this.itemCount,
    required this.items,
    required this.latestReleaseNo,
    required this.name,
    required this.ownerUserId,
    required this.publishStatus,
    required this.publishedAt,
    required this.screenshotRefs,
    required this.sortOrder,
    required this.status,
    required this.summary,
    required this.tags,
    required this.updatedAt,
    required this.updatedBy,
    required this.visibility
  });

  factory AiCollection.fromJson(Map<String, dynamic> json) {
    return AiCollection(
      capabilityCounts: (() {
        final map = _sdkworkAsMap(json['capabilityCounts']);
        if (map == null) {
          throw FormatException('AiCollection.capabilityCounts is required');
        }
        return AiCollectionCapabilityCounts.fromJson(map);
      })(),
      categoryId: (() {
        if (!json.containsKey('categoryId')) {
          throw FormatException('AiCollection.categoryId is required');
        }
        final _sdkworkRequiredValue = json['categoryId'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('AiCollection.categoryId is required');
        }
        return value;
      })();
      })(),
      categoryName: (() {
        if (!json.containsKey('categoryName')) {
          throw FormatException('AiCollection.categoryName is required');
        }
        final _sdkworkRequiredValue = json['categoryName'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('AiCollection.categoryName is required');
        }
        return value;
      })();
      })(),
      collectionKey: (() {
        final value = json['collectionKey']?.toString();
        if (value == null) {
          throw FormatException('AiCollection.collectionKey is required');
        }
        return value;
      })(),
      collectionKind: (() {
        final value = json['collectionKind']?.toString();
        if (value == null) {
          throw FormatException('AiCollection.collectionKind is required');
        }
        return value;
      })(),
      coverRef: (() {
        final value = json['coverRef']?.toString();
        if (value == null) {
          throw FormatException('AiCollection.coverRef is required');
        }
        return value;
      })(),
      createdAt: (() {
        final value = json['createdAt']?.toString();
        if (value == null) {
          throw FormatException('AiCollection.createdAt is required');
        }
        return value;
      })(),
      createdBy: (() {
        final value = json['createdBy']?.toString();
        if (value == null) {
          throw FormatException('AiCollection.createdBy is required');
        }
        return value;
      })(),
      description: (() {
        final value = json['description']?.toString();
        if (value == null) {
          throw FormatException('AiCollection.description is required');
        }
        return value;
      })(),
      featured: (() {
        final value = json['featured'];
        if (value is! bool) {
          throw FormatException('AiCollection.featured is required');
        }
        return value;
      })(),
      iconRef: (() {
        final value = json['iconRef']?.toString();
        if (value == null) {
          throw FormatException('AiCollection.iconRef is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('AiCollection.id is required');
        }
        return value;
      })(),
      itemCount: (() {
        final value = json['itemCount']?.toString();
        if (value == null) {
          throw FormatException('AiCollection.itemCount is required');
        }
        return value;
      })(),
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AiCollection.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AiCollectionItem.fromJson(map);
      })())
            .whereType<AiCollectionItem>()
            .toList();
      })(),
      latestReleaseNo: (() {
        if (!json.containsKey('latestReleaseNo')) {
          throw FormatException('AiCollection.latestReleaseNo is required');
        }
        final _sdkworkRequiredValue = json['latestReleaseNo'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue;
        if (value is! int) {
          throw FormatException('AiCollection.latestReleaseNo is required');
        }
        return value;
      })();
      })(),
      name: (() {
        final value = json['name']?.toString();
        if (value == null) {
          throw FormatException('AiCollection.name is required');
        }
        return value;
      })(),
      ownerUserId: (() {
        final value = json['ownerUserId']?.toString();
        if (value == null) {
          throw FormatException('AiCollection.ownerUserId is required');
        }
        return value;
      })(),
      publishStatus: (() {
        final value = json['publishStatus']?.toString();
        if (value == null) {
          throw FormatException('AiCollection.publishStatus is required');
        }
        return value;
      })(),
      publishedAt: (() {
        if (!json.containsKey('publishedAt')) {
          throw FormatException('AiCollection.publishedAt is required');
        }
        final _sdkworkRequiredValue = json['publishedAt'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('AiCollection.publishedAt is required');
        }
        return value;
      })();
      })(),
      screenshotRefs: (() {
        final list = _sdkworkAsList(json['screenshotRefs']);
        if (list == null) {
          throw FormatException('AiCollection.screenshotRefs is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      sortOrder: (() {
        final value = json['sortOrder'];
        if (value is! int) {
          throw FormatException('AiCollection.sortOrder is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('AiCollection.status is required');
        }
        return value;
      })(),
      summary: (() {
        final value = json['summary']?.toString();
        if (value == null) {
          throw FormatException('AiCollection.summary is required');
        }
        return value;
      })(),
      tags: (() {
        final list = _sdkworkAsList(json['tags']);
        if (list == null) {
          throw FormatException('AiCollection.tags is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      updatedAt: (() {
        final value = json['updatedAt']?.toString();
        if (value == null) {
          throw FormatException('AiCollection.updatedAt is required');
        }
        return value;
      })(),
      updatedBy: (() {
        final value = json['updatedBy']?.toString();
        if (value == null) {
          throw FormatException('AiCollection.updatedBy is required');
        }
        return value;
      })(),
      visibility: (() {
        final value = json['visibility']?.toString();
        if (value == null) {
          throw FormatException('AiCollection.visibility is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'capabilityCounts': capabilityCounts.toJson(),
      'categoryId': categoryId,
      'categoryName': categoryName,
      'collectionKey': collectionKey,
      'collectionKind': collectionKind,
      'coverRef': coverRef,
      'createdAt': createdAt,
      'createdBy': createdBy,
      'description': description,
      'featured': featured,
      'iconRef': iconRef,
      'id': id,
      'itemCount': itemCount,
      'items': items.map((item) => item.toJson()).toList(),
      'latestReleaseNo': latestReleaseNo,
      'name': name,
      'ownerUserId': ownerUserId,
      'publishStatus': publishStatus,
      'publishedAt': publishedAt,
      'screenshotRefs': screenshotRefs.map((item) => item).toList(),
      'sortOrder': sortOrder,
      'status': status,
      'summary': summary,
      'tags': tags.map((item) => item).toList(),
      'updatedAt': updatedAt,
      'updatedBy': updatedBy,
      'visibility': visibility,
    };
  }
}

class AiCollectionCapabilityCounts {
  final String agent;
  final String mcp;
  final String plugin;
  final String skill;

  AiCollectionCapabilityCounts({
    required this.agent,
    required this.mcp,
    required this.plugin,
    required this.skill
  });

  factory AiCollectionCapabilityCounts.fromJson(Map<String, dynamic> json) {
    return AiCollectionCapabilityCounts(
      agent: (() {
        final value = json['agent']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionCapabilityCounts.agent is required');
        }
        return value;
      })(),
      mcp: (() {
        final value = json['mcp']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionCapabilityCounts.mcp is required');
        }
        return value;
      })(),
      plugin: (() {
        final value = json['plugin']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionCapabilityCounts.plugin is required');
        }
        return value;
      })(),
      skill: (() {
        final value = json['skill']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionCapabilityCounts.skill is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'agent': agent,
      'mcp': mcp,
      'plugin': plugin,
      'skill': skill,
    };
  }
}

class AiCollectionCategory {
  final String categoryCode;
  final String collectionCount;
  final String collectionKind;
  final String createdAt;
  final String description;
  final String iconRef;
  final String id;
  final bool isSystem;
  final String name;
  final String? parentId;
  final int sortOrder;
  final String status;
  final String updatedAt;

  AiCollectionCategory({
    required this.categoryCode,
    required this.collectionCount,
    required this.collectionKind,
    required this.createdAt,
    required this.description,
    required this.iconRef,
    required this.id,
    required this.isSystem,
    required this.name,
    required this.parentId,
    required this.sortOrder,
    required this.status,
    required this.updatedAt
  });

  factory AiCollectionCategory.fromJson(Map<String, dynamic> json) {
    return AiCollectionCategory(
      categoryCode: (() {
        final value = json['categoryCode']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionCategory.categoryCode is required');
        }
        return value;
      })(),
      collectionCount: (() {
        final value = json['collectionCount']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionCategory.collectionCount is required');
        }
        return value;
      })(),
      collectionKind: (() {
        final value = json['collectionKind']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionCategory.collectionKind is required');
        }
        return value;
      })(),
      createdAt: (() {
        final value = json['createdAt']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionCategory.createdAt is required');
        }
        return value;
      })(),
      description: (() {
        final value = json['description']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionCategory.description is required');
        }
        return value;
      })(),
      iconRef: (() {
        final value = json['iconRef']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionCategory.iconRef is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionCategory.id is required');
        }
        return value;
      })(),
      isSystem: (() {
        final value = json['isSystem'];
        if (value is! bool) {
          throw FormatException('AiCollectionCategory.isSystem is required');
        }
        return value;
      })(),
      name: (() {
        final value = json['name']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionCategory.name is required');
        }
        return value;
      })(),
      parentId: (() {
        if (!json.containsKey('parentId')) {
          throw FormatException('AiCollectionCategory.parentId is required');
        }
        final _sdkworkRequiredValue = json['parentId'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('AiCollectionCategory.parentId is required');
        }
        return value;
      })();
      })(),
      sortOrder: (() {
        final value = json['sortOrder'];
        if (value is! int) {
          throw FormatException('AiCollectionCategory.sortOrder is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionCategory.status is required');
        }
        return value;
      })(),
      updatedAt: (() {
        final value = json['updatedAt']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionCategory.updatedAt is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'categoryCode': categoryCode,
      'collectionCount': collectionCount,
      'collectionKind': collectionKind,
      'createdAt': createdAt,
      'description': description,
      'iconRef': iconRef,
      'id': id,
      'isSystem': isSystem,
      'name': name,
      'parentId': parentId,
      'sortOrder': sortOrder,
      'status': status,
      'updatedAt': updatedAt,
    };
  }
}

class AiCollectionCategoryCreateRequest {
  final String categoryCode;
  final String collectionKind;
  final String? description;
  final String? iconRef;
  final String name;
  final String? parentId;
  final int? sortOrder;
  final String? status;

  AiCollectionCategoryCreateRequest({
    required this.categoryCode,
    required this.collectionKind,
    this.description,
    this.iconRef,
    required this.name,
    this.parentId,
    this.sortOrder,
    this.status
  });

  factory AiCollectionCategoryCreateRequest.fromJson(Map<String, dynamic> json) {
    return AiCollectionCategoryCreateRequest(
      categoryCode: (() {
        final value = json['categoryCode']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionCategoryCreateRequest.categoryCode is required');
        }
        return value;
      })(),
      collectionKind: (() {
        final value = json['collectionKind']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionCategoryCreateRequest.collectionKind is required');
        }
        return value;
      })(),
      description: json['description']?.toString(),
      iconRef: json['iconRef']?.toString(),
      name: (() {
        final value = json['name']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionCategoryCreateRequest.name is required');
        }
        return value;
      })(),
      parentId: json['parentId']?.toString(),
      sortOrder: json['sortOrder'] is int ? json['sortOrder'] : null,
      status: json['status']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'categoryCode': categoryCode,
      'collectionKind': collectionKind,
      'description': description,
      'iconRef': iconRef,
      'name': name,
      'parentId': parentId,
      'sortOrder': sortOrder,
      'status': status,
    };
  }
}

class AiCollectionCategoryItemResponse {
  final AiCollectionCategory item;

  AiCollectionCategoryItemResponse({
    required this.item
  });

  factory AiCollectionCategoryItemResponse.fromJson(Map<String, dynamic> json) {
    return AiCollectionCategoryItemResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('AiCollectionCategoryItemResponse.item is required');
        }
        return AiCollectionCategory.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class AiCollectionCategoryPage {
  final List<AiCollectionCategory> items;
  final PageInfo pageInfo;

  AiCollectionCategoryPage({
    required this.items,
    required this.pageInfo
  });

  factory AiCollectionCategoryPage.fromJson(Map<String, dynamic> json) {
    return AiCollectionCategoryPage(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AiCollectionCategoryPage.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AiCollectionCategory.fromJson(map);
      })())
            .whereType<AiCollectionCategory>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('AiCollectionCategoryPage.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class AiCollectionCategoryUpdateRequest {
  final String? description;
  final String? iconRef;
  final String? name;
  final String? parentId;
  final int? sortOrder;
  final String? status;

  AiCollectionCategoryUpdateRequest({
    this.description,
    this.iconRef,
    this.name,
    this.parentId,
    this.sortOrder,
    this.status
  });

  factory AiCollectionCategoryUpdateRequest.fromJson(Map<String, dynamic> json) {
    return AiCollectionCategoryUpdateRequest(
      description: json['description']?.toString(),
      iconRef: json['iconRef']?.toString(),
      name: json['name']?.toString(),
      parentId: json['parentId']?.toString(),
      sortOrder: json['sortOrder'] is int ? json['sortOrder'] : null,
      status: json['status']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'description': description,
      'iconRef': iconRef,
      'name': name,
      'parentId': parentId,
      'sortOrder': sortOrder,
      'status': status,
    };
  }
}

class AiCollectionCreateRequest {
  final String? categoryId;
  final String? collectionKey;
  final String collectionKind;
  final String? coverRef;
  final String? description;
  final bool? featured;
  final String? iconRef;
  final List<AiCollectionItemInput>? items;
  final String name;
  final List<String>? screenshotRefs;
  final int? sortOrder;
  final String? summary;
  final List<String>? tags;
  final String? visibility;

  AiCollectionCreateRequest({
    this.categoryId,
    this.collectionKey,
    required this.collectionKind,
    this.coverRef,
    this.description,
    this.featured,
    this.iconRef,
    this.items,
    required this.name,
    this.screenshotRefs,
    this.sortOrder,
    this.summary,
    this.tags,
    this.visibility
  });

  factory AiCollectionCreateRequest.fromJson(Map<String, dynamic> json) {
    return AiCollectionCreateRequest(
      categoryId: json['categoryId']?.toString(),
      collectionKey: json['collectionKey']?.toString(),
      collectionKind: (() {
        final value = json['collectionKind']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionCreateRequest.collectionKind is required');
        }
        return value;
      })(),
      coverRef: json['coverRef']?.toString(),
      description: json['description']?.toString(),
      featured: json['featured'] is bool ? json['featured'] : null,
      iconRef: json['iconRef']?.toString(),
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AiCollectionItemInput.fromJson(map);
      })())
            .whereType<AiCollectionItemInput>()
            .toList();
      })(),
      name: (() {
        final value = json['name']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionCreateRequest.name is required');
        }
        return value;
      })(),
      screenshotRefs: (() {
        final list = _sdkworkAsList(json['screenshotRefs']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      sortOrder: json['sortOrder'] is int ? json['sortOrder'] : null,
      summary: json['summary']?.toString(),
      tags: (() {
        final list = _sdkworkAsList(json['tags']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      visibility: json['visibility']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'categoryId': categoryId,
      'collectionKey': collectionKey,
      'collectionKind': collectionKind,
      'coverRef': coverRef,
      'description': description,
      'featured': featured,
      'iconRef': iconRef,
      'items': items?.map((item) => item.toJson()).toList(),
      'name': name,
      'screenshotRefs': screenshotRefs?.map((item) => item).toList(),
      'sortOrder': sortOrder,
      'summary': summary,
      'tags': tags?.map((item) => item).toList(),
      'visibility': visibility,
    };
  }
}

class AiCollectionItem {
  final String capabilityIconRef;
  final String capabilityKey;
  final String capabilityName;
  final String capabilityType;
  final String capabilityVersion;
  final String collectionId;
  final Map<String, dynamic> config;
  final String createdAt;
  final bool enabled;
  final String id;
  final int sortOrder;
  final String updatedAt;

  AiCollectionItem({
    required this.capabilityIconRef,
    required this.capabilityKey,
    required this.capabilityName,
    required this.capabilityType,
    required this.capabilityVersion,
    required this.collectionId,
    required this.config,
    required this.createdAt,
    required this.enabled,
    required this.id,
    required this.sortOrder,
    required this.updatedAt
  });

  factory AiCollectionItem.fromJson(Map<String, dynamic> json) {
    return AiCollectionItem(
      capabilityIconRef: (() {
        final value = json['capabilityIconRef']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionItem.capabilityIconRef is required');
        }
        return value;
      })(),
      capabilityKey: (() {
        final value = json['capabilityKey']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionItem.capabilityKey is required');
        }
        return value;
      })(),
      capabilityName: (() {
        final value = json['capabilityName']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionItem.capabilityName is required');
        }
        return value;
      })(),
      capabilityType: (() {
        final value = json['capabilityType']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionItem.capabilityType is required');
        }
        return value;
      })(),
      capabilityVersion: (() {
        final value = json['capabilityVersion']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionItem.capabilityVersion is required');
        }
        return value;
      })(),
      collectionId: (() {
        final value = json['collectionId']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionItem.collectionId is required');
        }
        return value;
      })(),
      config: (() {
        final map = _sdkworkAsMap(json['config']);
        if (map == null) {
          throw FormatException('AiCollectionItem.config is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      createdAt: (() {
        final value = json['createdAt']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionItem.createdAt is required');
        }
        return value;
      })(),
      enabled: (() {
        final value = json['enabled'];
        if (value is! bool) {
          throw FormatException('AiCollectionItem.enabled is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionItem.id is required');
        }
        return value;
      })(),
      sortOrder: (() {
        final value = json['sortOrder'];
        if (value is! int) {
          throw FormatException('AiCollectionItem.sortOrder is required');
        }
        return value;
      })(),
      updatedAt: (() {
        final value = json['updatedAt']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionItem.updatedAt is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'capabilityIconRef': capabilityIconRef,
      'capabilityKey': capabilityKey,
      'capabilityName': capabilityName,
      'capabilityType': capabilityType,
      'capabilityVersion': capabilityVersion,
      'collectionId': collectionId,
      'config': config.map((key, item) => MapEntry(key, item)),
      'createdAt': createdAt,
      'enabled': enabled,
      'id': id,
      'sortOrder': sortOrder,
      'updatedAt': updatedAt,
    };
  }
}

class AiCollectionItemInput {
  final String? capabilityIconRef;
  final String capabilityKey;
  final String? capabilityName;
  final String capabilityType;
  final String? capabilityVersion;
  final Map<String, dynamic>? config;
  final bool? enabled;
  final int? sortOrder;

  AiCollectionItemInput({
    this.capabilityIconRef,
    required this.capabilityKey,
    this.capabilityName,
    required this.capabilityType,
    this.capabilityVersion,
    this.config,
    this.enabled,
    this.sortOrder
  });

  factory AiCollectionItemInput.fromJson(Map<String, dynamic> json) {
    return AiCollectionItemInput(
      capabilityIconRef: json['capabilityIconRef']?.toString(),
      capabilityKey: (() {
        final value = json['capabilityKey']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionItemInput.capabilityKey is required');
        }
        return value;
      })(),
      capabilityName: json['capabilityName']?.toString(),
      capabilityType: (() {
        final value = json['capabilityType']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionItemInput.capabilityType is required');
        }
        return value;
      })(),
      capabilityVersion: json['capabilityVersion']?.toString(),
      config: (() {
        final map = _sdkworkAsMap(json['config']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      enabled: json['enabled'] is bool ? json['enabled'] : null,
      sortOrder: json['sortOrder'] is int ? json['sortOrder'] : null
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'capabilityIconRef': capabilityIconRef,
      'capabilityKey': capabilityKey,
      'capabilityName': capabilityName,
      'capabilityType': capabilityType,
      'capabilityVersion': capabilityVersion,
      'config': config?.map((key, item) => MapEntry(key, item)),
      'enabled': enabled,
      'sortOrder': sortOrder,
    };
  }
}

class AiCollectionItemResponse {
  final AiCollection item;

  AiCollectionItemResponse({
    required this.item
  });

  factory AiCollectionItemResponse.fromJson(Map<String, dynamic> json) {
    return AiCollectionItemResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('AiCollectionItemResponse.item is required');
        }
        return AiCollection.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class AiCollectionItemsReplaceRequest {
  final List<AiCollectionItemInput> items;

  AiCollectionItemsReplaceRequest({
    required this.items
  });

  factory AiCollectionItemsReplaceRequest.fromJson(Map<String, dynamic> json) {
    return AiCollectionItemsReplaceRequest(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AiCollectionItemsReplaceRequest.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AiCollectionItemInput.fromJson(map);
      })())
            .whereType<AiCollectionItemInput>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
    };
  }
}

class AiCollectionPage {
  final List<AiCollection> items;
  final PageInfo pageInfo;

  AiCollectionPage({
    required this.items,
    required this.pageInfo
  });

  factory AiCollectionPage.fromJson(Map<String, dynamic> json) {
    return AiCollectionPage(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AiCollectionPage.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AiCollection.fromJson(map);
      })())
            .whereType<AiCollection>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('AiCollectionPage.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class AiCollectionRelease {
  final String createdAt;
  final String id;
  final String itemCount;
  final String name;
  final String notes;
  final String publishedAt;
  final String publishedBy;
  final int releaseNo;
  final String releaseStatus;

  AiCollectionRelease({
    required this.createdAt,
    required this.id,
    required this.itemCount,
    required this.name,
    required this.notes,
    required this.publishedAt,
    required this.publishedBy,
    required this.releaseNo,
    required this.releaseStatus
  });

  factory AiCollectionRelease.fromJson(Map<String, dynamic> json) {
    return AiCollectionRelease(
      createdAt: (() {
        final value = json['createdAt']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionRelease.createdAt is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionRelease.id is required');
        }
        return value;
      })(),
      itemCount: (() {
        final value = json['itemCount']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionRelease.itemCount is required');
        }
        return value;
      })(),
      name: (() {
        final value = json['name']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionRelease.name is required');
        }
        return value;
      })(),
      notes: (() {
        final value = json['notes']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionRelease.notes is required');
        }
        return value;
      })(),
      publishedAt: (() {
        final value = json['publishedAt']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionRelease.publishedAt is required');
        }
        return value;
      })(),
      publishedBy: (() {
        final value = json['publishedBy']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionRelease.publishedBy is required');
        }
        return value;
      })(),
      releaseNo: (() {
        final value = json['releaseNo'];
        if (value is! int) {
          throw FormatException('AiCollectionRelease.releaseNo is required');
        }
        return value;
      })(),
      releaseStatus: (() {
        final value = json['releaseStatus']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionRelease.releaseStatus is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'createdAt': createdAt,
      'id': id,
      'itemCount': itemCount,
      'name': name,
      'notes': notes,
      'publishedAt': publishedAt,
      'publishedBy': publishedBy,
      'releaseNo': releaseNo,
      'releaseStatus': releaseStatus,
    };
  }
}

class AiCollectionReleasePage {
  final List<AiCollectionRelease> items;
  final PageInfo pageInfo;

  AiCollectionReleasePage({
    required this.items,
    required this.pageInfo
  });

  factory AiCollectionReleasePage.fromJson(Map<String, dynamic> json) {
    return AiCollectionReleasePage(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('AiCollectionReleasePage.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AiCollectionRelease.fromJson(map);
      })())
            .whereType<AiCollectionRelease>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('AiCollectionReleasePage.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class AiCollectionStatusUpdateRequest {
  final String? notes;
  final String publishStatus;

  AiCollectionStatusUpdateRequest({
    this.notes,
    required this.publishStatus
  });

  factory AiCollectionStatusUpdateRequest.fromJson(Map<String, dynamic> json) {
    return AiCollectionStatusUpdateRequest(
      notes: json['notes']?.toString(),
      publishStatus: (() {
        final value = json['publishStatus']?.toString();
        if (value == null) {
          throw FormatException('AiCollectionStatusUpdateRequest.publishStatus is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'notes': notes,
      'publishStatus': publishStatus,
    };
  }
}

class AiCollectionUpdateRequest {
  final String? categoryId;
  final String? coverRef;
  final String? description;
  final bool? featured;
  final String? iconRef;
  final String? name;
  final List<String>? screenshotRefs;
  final int? sortOrder;
  final String? status;
  final String? summary;
  final List<String>? tags;
  final String? visibility;

  AiCollectionUpdateRequest({
    this.categoryId,
    this.coverRef,
    this.description,
    this.featured,
    this.iconRef,
    this.name,
    this.screenshotRefs,
    this.sortOrder,
    this.status,
    this.summary,
    this.tags,
    this.visibility
  });

  factory AiCollectionUpdateRequest.fromJson(Map<String, dynamic> json) {
    return AiCollectionUpdateRequest(
      categoryId: json['categoryId']?.toString(),
      coverRef: json['coverRef']?.toString(),
      description: json['description']?.toString(),
      featured: json['featured'] is bool ? json['featured'] : null,
      iconRef: json['iconRef']?.toString(),
      name: json['name']?.toString(),
      screenshotRefs: (() {
        final list = _sdkworkAsList(json['screenshotRefs']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      sortOrder: json['sortOrder'] is int ? json['sortOrder'] : null,
      status: json['status']?.toString(),
      summary: json['summary']?.toString(),
      tags: (() {
        final list = _sdkworkAsList(json['tags']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      visibility: json['visibility']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'categoryId': categoryId,
      'coverRef': coverRef,
      'description': description,
      'featured': featured,
      'iconRef': iconRef,
      'name': name,
      'screenshotRefs': screenshotRefs?.map((item) => item).toList(),
      'sortOrder': sortOrder,
      'status': status,
      'summary': summary,
      'tags': tags?.map((item) => item).toList(),
      'visibility': visibility,
    };
  }
}

class AnalyticsAdminOverviewRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  AnalyticsAdminOverviewRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory AnalyticsAdminOverviewRetrieveResult.fromJson(Map<String, dynamic> json) {
    return AnalyticsAdminOverviewRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('AnalyticsAdminOverviewRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('AnalyticsAdminOverviewRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class AppSettingsRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  AppSettingsRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory AppSettingsRetrieveResult.fromJson(Map<String, dynamic> json) {
    return AppSettingsRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('AppSettingsRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('AppSettingsRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class AppSettingsUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  AppSettingsUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory AppSettingsUpdateResult.fromJson(Map<String, dynamic> json) {
    return AppSettingsUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('AppSettingsUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('AppSettingsUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class AuthSettingsRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  AuthSettingsRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory AuthSettingsRetrieveResult.fromJson(Map<String, dynamic> json) {
    return AuthSettingsRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('AuthSettingsRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('AuthSettingsRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class AuthSettingsUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  AuthSettingsUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory AuthSettingsUpdateResult.fromJson(Map<String, dynamic> json) {
    return AuthSettingsUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('AuthSettingsUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('AuthSettingsUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class CacheInstancesRefreshResult {
  final int code;
  final dynamic data;
  final String traceId;

  CacheInstancesRefreshResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory CacheInstancesRefreshResult.fromJson(Map<String, dynamic> json) {
    return CacheInstancesRefreshResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('CacheInstancesRefreshResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('CacheInstancesRefreshResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class CacheNamespaceKeyPage {
  final String instanceName;
  final List<Map<String, dynamic>> items;
  final String namespace;
  final PageInfo pageInfo;
  final String returnedItems;
  final bool scanComplete;
  final String scannedItems;

  CacheNamespaceKeyPage({
    required this.instanceName,
    required this.items,
    required this.namespace,
    required this.pageInfo,
    required this.returnedItems,
    required this.scanComplete,
    required this.scannedItems
  });

  factory CacheNamespaceKeyPage.fromJson(Map<String, dynamic> json) {
    return CacheNamespaceKeyPage(
      instanceName: (() {
        final value = json['instanceName']?.toString();
        if (value == null) {
          throw FormatException('CacheNamespaceKeyPage.instanceName is required');
        }
        return value;
      })(),
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('CacheNamespaceKeyPage.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, nestedItem) {
          final deserialized = nestedItem?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })())
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      namespace: (() {
        final value = json['namespace']?.toString();
        if (value == null) {
          throw FormatException('CacheNamespaceKeyPage.namespace is required');
        }
        return value;
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('CacheNamespaceKeyPage.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })(),
      returnedItems: (() {
        final value = json['returnedItems']?.toString();
        if (value == null) {
          throw FormatException('CacheNamespaceKeyPage.returnedItems is required');
        }
        return value;
      })(),
      scanComplete: (() {
        final value = json['scanComplete'];
        if (value is! bool) {
          throw FormatException('CacheNamespaceKeyPage.scanComplete is required');
        }
        return value;
      })(),
      scannedItems: (() {
        final value = json['scannedItems']?.toString();
        if (value == null) {
          throw FormatException('CacheNamespaceKeyPage.scannedItems is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'instanceName': instanceName,
      'items': items.map((item) => item.map((key, nestedItem) => MapEntry(key, nestedItem))).toList(),
      'namespace': namespace,
      'pageInfo': pageInfo.toJson(),
      'returnedItems': returnedItems,
      'scanComplete': scanComplete,
      'scannedItems': scannedItems,
    };
  }
}

class CacheNamespacesKeysListResult {
  final int code;
  final dynamic data;
  final String traceId;

  CacheNamespacesKeysListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory CacheNamespacesKeysListResult.fromJson(Map<String, dynamic> json) {
    return CacheNamespacesKeysListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('CacheNamespacesKeysListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('CacheNamespacesKeysListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class CacheNamespacesRefreshResult {
  final int code;
  final dynamic data;
  final String traceId;

  CacheNamespacesRefreshResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory CacheNamespacesRefreshResult.fromJson(Map<String, dynamic> json) {
    return CacheNamespacesRefreshResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('CacheNamespacesRefreshResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('CacheNamespacesRefreshResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class CacheOperationOutcome {
  final String cacheKey;
  final String deletedEntries;
  final String instanceName;
  final String namespace;
  final String operation;
  final String refreshedEntries;
  final String status;

  CacheOperationOutcome({
    required this.cacheKey,
    required this.deletedEntries,
    required this.instanceName,
    required this.namespace,
    required this.operation,
    required this.refreshedEntries,
    required this.status
  });

  factory CacheOperationOutcome.fromJson(Map<String, dynamic> json) {
    return CacheOperationOutcome(
      cacheKey: (() {
        final value = json['cacheKey']?.toString();
        if (value == null) {
          throw FormatException('CacheOperationOutcome.cacheKey is required');
        }
        return value;
      })(),
      deletedEntries: (() {
        final value = json['deletedEntries']?.toString();
        if (value == null) {
          throw FormatException('CacheOperationOutcome.deletedEntries is required');
        }
        return value;
      })(),
      instanceName: (() {
        final value = json['instanceName']?.toString();
        if (value == null) {
          throw FormatException('CacheOperationOutcome.instanceName is required');
        }
        return value;
      })(),
      namespace: (() {
        final value = json['namespace']?.toString();
        if (value == null) {
          throw FormatException('CacheOperationOutcome.namespace is required');
        }
        return value;
      })(),
      operation: (() {
        final value = json['operation']?.toString();
        if (value == null) {
          throw FormatException('CacheOperationOutcome.operation is required');
        }
        return value;
      })(),
      refreshedEntries: (() {
        final value = json['refreshedEntries']?.toString();
        if (value == null) {
          throw FormatException('CacheOperationOutcome.refreshedEntries is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('CacheOperationOutcome.status is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'cacheKey': cacheKey,
      'deletedEntries': deletedEntries,
      'instanceName': instanceName,
      'namespace': namespace,
      'operation': operation,
      'refreshedEntries': refreshedEntries,
      'status': status,
    };
  }
}

class CacheOverview {
  final List<Map<String, dynamic>> instances;
  final List<Map<String, dynamic>> namespacePolicies;
  final Map<String, dynamic> summary;

  CacheOverview({
    required this.instances,
    required this.namespacePolicies,
    required this.summary
  });

  factory CacheOverview.fromJson(Map<String, dynamic> json) {
    return CacheOverview(
      instances: (() {
        final list = _sdkworkAsList(json['instances']);
        if (list == null) {
          throw FormatException('CacheOverview.instances is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, nestedItem) {
          final deserialized = nestedItem?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })())
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      namespacePolicies: (() {
        final list = _sdkworkAsList(json['namespacePolicies']);
        if (list == null) {
          throw FormatException('CacheOverview.namespacePolicies is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, nestedItem) {
          final deserialized = nestedItem?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })())
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      summary: (() {
        final map = _sdkworkAsMap(json['summary']);
        if (map == null) {
          throw FormatException('CacheOverview.summary is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'instances': instances.map((item) => item.map((key, nestedItem) => MapEntry(key, nestedItem))).toList(),
      'namespacePolicies': namespacePolicies.map((item) => item.map((key, nestedItem) => MapEntry(key, nestedItem))).toList(),
      'summary': summary.map((key, item) => MapEntry(key, item)),
    };
  }
}

class CacheOverviewRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  CacheOverviewRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory CacheOverviewRetrieveResult.fromJson(Map<String, dynamic> json) {
    return CacheOverviewRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('CacheOverviewRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('CacheOverviewRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class CacheRefreshResult {
  final int code;
  final dynamic data;
  final String traceId;

  CacheRefreshResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory CacheRefreshResult.fromJson(Map<String, dynamic> json) {
    return CacheRefreshResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('CacheRefreshResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('CacheRefreshResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ChainPolicyInput {
  final Map<String, dynamic>? concurrency;
  final Map<String, dynamic>? ipAccess;
  final String? policyName;
  final Map<String, dynamic>? stages;

  ChainPolicyInput({
    this.concurrency,
    this.ipAccess,
    this.policyName,
    this.stages
  });

  factory ChainPolicyInput.fromJson(Map<String, dynamic> json) {
    return ChainPolicyInput(
      concurrency: _sdkworkAsMap(json['concurrency']),
      ipAccess: _sdkworkAsMap(json['ipAccess']),
      policyName: json['policyName']?.toString(),
      stages: _sdkworkAsMap(json['stages'])
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'concurrency': concurrency,
      'ipAccess': ipAccess,
      'policyName': policyName,
      'stages': stages,
    };
  }
}

class ChainPolicyResult {
  final Map<String, dynamic> item;

  ChainPolicyResult({
    required this.item
  });

  factory ChainPolicyResult.fromJson(Map<String, dynamic> json) {
    return ChainPolicyResult(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('ChainPolicyResult.item is required');
        }
        return map;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item,
    };
  }
}

class ChainsPolicyApiKeyRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  ChainsPolicyApiKeyRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ChainsPolicyApiKeyRetrieveResult.fromJson(Map<String, dynamic> json) {
    return ChainsPolicyApiKeyRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ChainsPolicyApiKeyRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ChainsPolicyApiKeyRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ChainsPolicyRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  ChainsPolicyRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ChainsPolicyRetrieveResult.fromJson(Map<String, dynamic> json) {
    return ChainsPolicyRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ChainsPolicyRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ChainsPolicyRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ChainsPolicyUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  ChainsPolicyUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ChainsPolicyUpdateResult.fromJson(Map<String, dynamic> json) {
    return ChainsPolicyUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ChainsPolicyUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ChainsPolicyUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class CollectionCategoriesCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  CollectionCategoriesCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory CollectionCategoriesCreateResult.fromJson(Map<String, dynamic> json) {
    return CollectionCategoriesCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('CollectionCategoriesCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('CollectionCategoriesCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class CollectionCategoriesDefaultsCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  CollectionCategoriesDefaultsCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory CollectionCategoriesDefaultsCreateResult.fromJson(Map<String, dynamic> json) {
    return CollectionCategoriesDefaultsCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('CollectionCategoriesDefaultsCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('CollectionCategoriesDefaultsCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class CollectionCategoriesListResult {
  final int code;
  final dynamic data;
  final String traceId;

  CollectionCategoriesListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory CollectionCategoriesListResult.fromJson(Map<String, dynamic> json) {
    return CollectionCategoriesListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('CollectionCategoriesListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('CollectionCategoriesListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class CollectionCategoriesUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  CollectionCategoriesUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory CollectionCategoriesUpdateResult.fromJson(Map<String, dynamic> json) {
    return CollectionCategoriesUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('CollectionCategoriesUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('CollectionCategoriesUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class CollectionsCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  CollectionsCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory CollectionsCreateResult.fromJson(Map<String, dynamic> json) {
    return CollectionsCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('CollectionsCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('CollectionsCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class CollectionsItemsUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  CollectionsItemsUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory CollectionsItemsUpdateResult.fromJson(Map<String, dynamic> json) {
    return CollectionsItemsUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('CollectionsItemsUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('CollectionsItemsUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class CollectionsListResult {
  final int code;
  final dynamic data;
  final String traceId;

  CollectionsListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory CollectionsListResult.fromJson(Map<String, dynamic> json) {
    return CollectionsListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('CollectionsListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('CollectionsListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class CollectionsReleasesListResult {
  final int code;
  final dynamic data;
  final String traceId;

  CollectionsReleasesListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory CollectionsReleasesListResult.fromJson(Map<String, dynamic> json) {
    return CollectionsReleasesListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('CollectionsReleasesListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('CollectionsReleasesListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class CollectionsRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  CollectionsRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory CollectionsRetrieveResult.fromJson(Map<String, dynamic> json) {
    return CollectionsRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('CollectionsRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('CollectionsRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class CollectionsStatusUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  CollectionsStatusUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory CollectionsStatusUpdateResult.fromJson(Map<String, dynamic> json) {
    return CollectionsStatusUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('CollectionsStatusUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('CollectionsStatusUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class CollectionsUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  CollectionsUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory CollectionsUpdateResult.fromJson(Map<String, dynamic> json) {
    return CollectionsUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('CollectionsUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('CollectionsUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class CreateUpstreamAccountCredentialRequest {
  final String credentialName;
  final String? expiresAt;
  final int? priority;
  final String secret;

  CreateUpstreamAccountCredentialRequest({
    required this.credentialName,
    this.expiresAt,
    this.priority,
    required this.secret
  });

  factory CreateUpstreamAccountCredentialRequest.fromJson(Map<String, dynamic> json) {
    return CreateUpstreamAccountCredentialRequest(
      credentialName: (() {
        final value = json['credentialName']?.toString();
        if (value == null) {
          throw FormatException('CreateUpstreamAccountCredentialRequest.credentialName is required');
        }
        return value;
      })(),
      expiresAt: json['expiresAt']?.toString(),
      priority: json['priority'] is int ? json['priority'] : null,
      secret: (() {
        final value = json['secret']?.toString();
        if (value == null) {
          throw FormatException('CreateUpstreamAccountCredentialRequest.secret is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'credentialName': credentialName,
      'expiresAt': expiresAt,
      'priority': priority,
      'secret': secret,
    };
  }
}

class CreateUpstreamAccountGroupRequest {
  final UpstreamAccountGroupBillingSchedule? billingSchedule;
  final String? description;
  final int? environment;
  final String? fallbackMode;
  final String? groupCode;
  final String groupName;
  final String? groupType;
  final List<String>? modalities;
  final List<Map<String, dynamic>>? modelBlacklist;
  final List<Map<String, dynamic>>? modelWhitelist;
  final int? priority;
  final String? routingStrategy;
  final String? saleMultiplier;
  final int? status;
  final List<Map<String, dynamic>>? supportedModels;
  final List<String>? supportedVendors;
  final List<String>? tags;

  CreateUpstreamAccountGroupRequest({
    this.billingSchedule,
    this.description,
    this.environment,
    this.fallbackMode,
    this.groupCode,
    required this.groupName,
    this.groupType,
    this.modalities,
    this.modelBlacklist,
    this.modelWhitelist,
    this.priority,
    this.routingStrategy,
    this.saleMultiplier,
    this.status,
    this.supportedModels,
    this.supportedVendors,
    this.tags
  });

  factory CreateUpstreamAccountGroupRequest.fromJson(Map<String, dynamic> json) {
    return CreateUpstreamAccountGroupRequest(
      billingSchedule: (() {
        final map = _sdkworkAsMap(json['billingSchedule']);
        return map == null ? null : UpstreamAccountGroupBillingSchedule.fromJson(map);
      })(),
      description: json['description']?.toString(),
      environment: json['environment'] is int ? json['environment'] : null,
      fallbackMode: json['fallbackMode']?.toString(),
      groupCode: json['groupCode']?.toString(),
      groupName: (() {
        final value = json['groupName']?.toString();
        if (value == null) {
          throw FormatException('CreateUpstreamAccountGroupRequest.groupName is required');
        }
        return value;
      })(),
      groupType: json['groupType']?.toString(),
      modalities: (() {
        final list = _sdkworkAsList(json['modalities']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      modelBlacklist: (() {
        final list = _sdkworkAsList(json['modelBlacklist']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => _sdkworkAsMap(item))
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      modelWhitelist: (() {
        final list = _sdkworkAsList(json['modelWhitelist']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => _sdkworkAsMap(item))
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      priority: json['priority'] is int ? json['priority'] : null,
      routingStrategy: json['routingStrategy']?.toString(),
      saleMultiplier: json['saleMultiplier']?.toString(),
      status: json['status'] is int ? json['status'] : null,
      supportedModels: (() {
        final list = _sdkworkAsList(json['supportedModels']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => _sdkworkAsMap(item))
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      supportedVendors: (() {
        final list = _sdkworkAsList(json['supportedVendors']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      tags: (() {
        final list = _sdkworkAsList(json['tags']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'billingSchedule': billingSchedule?.toJson(),
      'description': description,
      'environment': environment,
      'fallbackMode': fallbackMode,
      'groupCode': groupCode,
      'groupName': groupName,
      'groupType': groupType,
      'modalities': modalities?.map((item) => item).toList(),
      'modelBlacklist': modelBlacklist?.map((item) => item).toList(),
      'modelWhitelist': modelWhitelist?.map((item) => item).toList(),
      'priority': priority,
      'routingStrategy': routingStrategy,
      'saleMultiplier': saleMultiplier,
      'status': status,
      'supportedModels': supportedModels?.map((item) => item).toList(),
      'supportedVendors': supportedVendors?.map((item) => item).toList(),
      'tags': tags?.map((item) => item).toList(),
    };
  }
}

class CreateUpstreamAccountGroupTagRequest {
  final String? colorToken;
  final Map<String, String> labelI18n;
  final int? sortOrder;
  final int? status;
  final String tagCode;

  CreateUpstreamAccountGroupTagRequest({
    this.colorToken,
    required this.labelI18n,
    this.sortOrder,
    this.status,
    required this.tagCode
  });

  factory CreateUpstreamAccountGroupTagRequest.fromJson(Map<String, dynamic> json) {
    return CreateUpstreamAccountGroupTagRequest(
      colorToken: json['colorToken']?.toString(),
      labelI18n: (() {
        final map = _sdkworkAsMap(json['labelI18n']);
        if (map == null) {
          throw FormatException('CreateUpstreamAccountGroupTagRequest.labelI18n is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      sortOrder: json['sortOrder'] is int ? json['sortOrder'] : null,
      status: json['status'] is int ? json['status'] : null,
      tagCode: (() {
        final value = json['tagCode']?.toString();
        if (value == null) {
          throw FormatException('CreateUpstreamAccountGroupTagRequest.tagCode is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'colorToken': colorToken,
      'labelI18n': labelI18n.map((key, item) => MapEntry(key, item)),
      'sortOrder': sortOrder,
      'status': status,
      'tagCode': tagCode,
    };
  }
}

class CreateUpstreamAccountMembershipInput {
  final bool? enabled;
  final String groupId;
  final int? priority;
  final int? routingWeight;
  final List<UpstreamAccountGroupModelListEntry>? supportedModels;

  CreateUpstreamAccountMembershipInput({
    this.enabled,
    required this.groupId,
    this.priority,
    this.routingWeight,
    this.supportedModels
  });

  factory CreateUpstreamAccountMembershipInput.fromJson(Map<String, dynamic> json) {
    return CreateUpstreamAccountMembershipInput(
      enabled: json['enabled'] is bool ? json['enabled'] : null,
      groupId: (() {
        final value = json['groupId']?.toString();
        if (value == null) {
          throw FormatException('CreateUpstreamAccountMembershipInput.groupId is required');
        }
        return value;
      })(),
      priority: json['priority'] is int ? json['priority'] : null,
      routingWeight: json['routingWeight'] is int ? json['routingWeight'] : null,
      supportedModels: (() {
        final list = _sdkworkAsList(json['supportedModels']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamAccountGroupModelListEntry.fromJson(map);
      })())
            .whereType<UpstreamAccountGroupModelListEntry>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'enabled': enabled,
      'groupId': groupId,
      'priority': priority,
      'routingWeight': routingWeight,
      'supportedModels': supportedModels?.map((item) => item.toJson()).toList(),
    };
  }
}

class CreateUpstreamAccountRequest {
  final String? accountCode;
  final String accountName;
  final String? accountType;
  final String? apiKey;
  final String authMethodCode;
  final String? contractCostMultiplier;
  final String? defaultBaseUrl;
  final int? environment;
  final String? externalAccountId;
  final List<CreateUpstreamAccountMembershipInput>? memberships;
  final bool? mockEnabled;
  final String? preferredEndpointId;
  final List<LlmProtocolConfig>? protocols;
  final String? quotaLimit;
  final String? regionCode;
  final String? rpmLimit;
  final int? status;
  final String supplierId;
  final int? timeoutMs;
  final String? upstreamBalanceCurrency;

  CreateUpstreamAccountRequest({
    this.accountCode,
    required this.accountName,
    this.accountType,
    this.apiKey,
    required this.authMethodCode,
    this.contractCostMultiplier,
    this.defaultBaseUrl,
    this.environment,
    this.externalAccountId,
    this.memberships,
    this.mockEnabled,
    this.preferredEndpointId,
    this.protocols,
    this.quotaLimit,
    this.regionCode,
    this.rpmLimit,
    this.status,
    required this.supplierId,
    this.timeoutMs,
    this.upstreamBalanceCurrency
  });

  factory CreateUpstreamAccountRequest.fromJson(Map<String, dynamic> json) {
    return CreateUpstreamAccountRequest(
      accountCode: json['accountCode']?.toString(),
      accountName: (() {
        final value = json['accountName']?.toString();
        if (value == null) {
          throw FormatException('CreateUpstreamAccountRequest.accountName is required');
        }
        return value;
      })(),
      accountType: json['accountType']?.toString(),
      apiKey: json['apiKey']?.toString(),
      authMethodCode: (() {
        final value = json['authMethodCode']?.toString();
        if (value == null) {
          throw FormatException('CreateUpstreamAccountRequest.authMethodCode is required');
        }
        return value;
      })(),
      contractCostMultiplier: json['contractCostMultiplier']?.toString(),
      defaultBaseUrl: json['defaultBaseUrl']?.toString(),
      environment: json['environment'] is int ? json['environment'] : null,
      externalAccountId: json['externalAccountId']?.toString(),
      memberships: (() {
        final list = _sdkworkAsList(json['memberships']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : CreateUpstreamAccountMembershipInput.fromJson(map);
      })())
            .whereType<CreateUpstreamAccountMembershipInput>()
            .toList();
      })(),
      mockEnabled: json['mockEnabled'] is bool ? json['mockEnabled'] : null,
      preferredEndpointId: json['preferredEndpointId']?.toString(),
      protocols: (() {
        final list = _sdkworkAsList(json['protocols']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : LlmProtocolConfig.fromJson(map);
      })())
            .whereType<LlmProtocolConfig>()
            .toList();
      })(),
      quotaLimit: json['quotaLimit']?.toString(),
      regionCode: json['regionCode']?.toString(),
      rpmLimit: json['rpmLimit']?.toString(),
      status: json['status'] is int ? json['status'] : null,
      supplierId: (() {
        final value = json['supplierId']?.toString();
        if (value == null) {
          throw FormatException('CreateUpstreamAccountRequest.supplierId is required');
        }
        return value;
      })(),
      timeoutMs: json['timeoutMs'] is int ? json['timeoutMs'] : null,
      upstreamBalanceCurrency: json['upstreamBalanceCurrency']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accountCode': accountCode,
      'accountName': accountName,
      'accountType': accountType,
      'apiKey': apiKey,
      'authMethodCode': authMethodCode,
      'contractCostMultiplier': contractCostMultiplier,
      'defaultBaseUrl': defaultBaseUrl,
      'environment': environment,
      'externalAccountId': externalAccountId,
      'memberships': memberships?.map((item) => item.toJson()).toList(),
      'mockEnabled': mockEnabled,
      'preferredEndpointId': preferredEndpointId,
      'protocols': protocols?.map((item) => item.toJson()).toList(),
      'quotaLimit': quotaLimit,
      'regionCode': regionCode,
      'rpmLimit': rpmLimit,
      'status': status,
      'supplierId': supplierId,
      'timeoutMs': timeoutMs,
      'upstreamBalanceCurrency': upstreamBalanceCurrency,
    };
  }
}

class CreateUpstreamSupplierRechargeOrderRequest {
  final String? amount;
  final String? packageId;
  final String? paymentMethod;

  CreateUpstreamSupplierRechargeOrderRequest({
    this.amount,
    this.packageId,
    this.paymentMethod
  });

  factory CreateUpstreamSupplierRechargeOrderRequest.fromJson(Map<String, dynamic> json) {
    return CreateUpstreamSupplierRechargeOrderRequest(
      amount: json['amount']?.toString(),
      packageId: json['packageId']?.toString(),
      paymentMethod: json['paymentMethod']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'amount': amount,
      'packageId': packageId,
      'paymentMethod': paymentMethod,
    };
  }
}

class CreateUpstreamSupplierRequest {
  final String adapterCode;
  final String? defaultBaseUrl;
  final String? defaultVendorCode;
  final String? description;
  final String? displayName;
  final String? docsUrl;
  final int? environment;
  final List<UpstreamSupplierModelListEntry>? modelBlacklist;
  final List<UpstreamSupplierModelListEntry>? modelWhitelist;
  final List<LlmProtocolConfig> protocols;
  final String? regionCode;
  final int? sortOrder;
  final int? status;
  final String? supplierCode;
  final String supplierName;
  final String supplierType;
  final String? websiteUrl;

  CreateUpstreamSupplierRequest({
    required this.adapterCode,
    this.defaultBaseUrl,
    this.defaultVendorCode,
    this.description,
    this.displayName,
    this.docsUrl,
    this.environment,
    this.modelBlacklist,
    this.modelWhitelist,
    required this.protocols,
    this.regionCode,
    this.sortOrder,
    this.status,
    this.supplierCode,
    required this.supplierName,
    required this.supplierType,
    this.websiteUrl
  });

  factory CreateUpstreamSupplierRequest.fromJson(Map<String, dynamic> json) {
    return CreateUpstreamSupplierRequest(
      adapterCode: (() {
        final value = json['adapterCode']?.toString();
        if (value == null) {
          throw FormatException('CreateUpstreamSupplierRequest.adapterCode is required');
        }
        return value;
      })(),
      defaultBaseUrl: json['defaultBaseUrl']?.toString(),
      defaultVendorCode: json['defaultVendorCode']?.toString(),
      description: json['description']?.toString(),
      displayName: json['displayName']?.toString(),
      docsUrl: json['docsUrl']?.toString(),
      environment: json['environment'] is int ? json['environment'] : null,
      modelBlacklist: (() {
        final list = _sdkworkAsList(json['modelBlacklist']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamSupplierModelListEntry.fromJson(map);
      })())
            .whereType<UpstreamSupplierModelListEntry>()
            .toList();
      })(),
      modelWhitelist: (() {
        final list = _sdkworkAsList(json['modelWhitelist']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamSupplierModelListEntry.fromJson(map);
      })())
            .whereType<UpstreamSupplierModelListEntry>()
            .toList();
      })(),
      protocols: (() {
        final list = _sdkworkAsList(json['protocols']);
        if (list == null) {
          throw FormatException('CreateUpstreamSupplierRequest.protocols is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : LlmProtocolConfig.fromJson(map);
      })())
            .whereType<LlmProtocolConfig>()
            .toList();
      })(),
      regionCode: json['regionCode']?.toString(),
      sortOrder: json['sortOrder'] is int ? json['sortOrder'] : null,
      status: json['status'] is int ? json['status'] : null,
      supplierCode: json['supplierCode']?.toString(),
      supplierName: (() {
        final value = json['supplierName']?.toString();
        if (value == null) {
          throw FormatException('CreateUpstreamSupplierRequest.supplierName is required');
        }
        return value;
      })(),
      supplierType: (() {
        final value = json['supplierType']?.toString();
        if (value == null) {
          throw FormatException('CreateUpstreamSupplierRequest.supplierType is required');
        }
        return value;
      })(),
      websiteUrl: json['websiteUrl']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'adapterCode': adapterCode,
      'defaultBaseUrl': defaultBaseUrl,
      'defaultVendorCode': defaultVendorCode,
      'description': description,
      'displayName': displayName,
      'docsUrl': docsUrl,
      'environment': environment,
      'modelBlacklist': modelBlacklist?.map((item) => item.toJson()).toList(),
      'modelWhitelist': modelWhitelist?.map((item) => item.toJson()).toList(),
      'protocols': protocols.map((item) => item.toJson()).toList(),
      'regionCode': regionCode,
      'sortOrder': sortOrder,
      'status': status,
      'supplierCode': supplierCode,
      'supplierName': supplierName,
      'supplierType': supplierType,
      'websiteUrl': websiteUrl,
    };
  }
}

class DashboardAdminOverviewRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  DashboardAdminOverviewRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory DashboardAdminOverviewRetrieveResult.fromJson(Map<String, dynamic> json) {
    return DashboardAdminOverviewRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('DashboardAdminOverviewRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('DashboardAdminOverviewRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class DataCenterAudit {
  final String action;
  final String actor;
  final String at;
  final String id;
  final String object;
  final String result;
  final String rowCount;

  DataCenterAudit({
    required this.action,
    required this.actor,
    required this.at,
    required this.id,
    required this.object,
    required this.result,
    required this.rowCount
  });

  factory DataCenterAudit.fromJson(Map<String, dynamic> json) {
    return DataCenterAudit(
      action: (() {
        final value = json['action']?.toString();
        if (value == null) {
          throw FormatException('DataCenterAudit.action is required');
        }
        return value;
      })(),
      actor: (() {
        final value = json['actor']?.toString();
        if (value == null) {
          throw FormatException('DataCenterAudit.actor is required');
        }
        return value;
      })(),
      at: (() {
        final value = json['at']?.toString();
        if (value == null) {
          throw FormatException('DataCenterAudit.at is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('DataCenterAudit.id is required');
        }
        return value;
      })(),
      object: (() {
        final value = json['object']?.toString();
        if (value == null) {
          throw FormatException('DataCenterAudit.object is required');
        }
        return value;
      })(),
      result: (() {
        final value = json['result']?.toString();
        if (value == null) {
          throw FormatException('DataCenterAudit.result is required');
        }
        return value;
      })(),
      rowCount: (() {
        final value = json['rowCount']?.toString();
        if (value == null) {
          throw FormatException('DataCenterAudit.rowCount is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'action': action,
      'actor': actor,
      'at': at,
      'id': id,
      'object': object,
      'result': result,
      'rowCount': rowCount,
    };
  }
}

class DataCenterAuditPage {
  final List<DataCenterAudit> items;
  final PageInfo pageInfo;

  DataCenterAuditPage({
    required this.items,
    required this.pageInfo
  });

  factory DataCenterAuditPage.fromJson(Map<String, dynamic> json) {
    return DataCenterAuditPage(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('DataCenterAuditPage.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : DataCenterAudit.fromJson(map);
      })())
            .whereType<DataCenterAudit>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('DataCenterAuditPage.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class DataCenterAuditsListResult {
  final int code;
  final dynamic data;
  final String traceId;

  DataCenterAuditsListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory DataCenterAuditsListResult.fromJson(Map<String, dynamic> json) {
    return DataCenterAuditsListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('DataCenterAuditsListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('DataCenterAuditsListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class DataCenterExport {
  final String datasetName;
  final String? expiresAt;
  final String id;
  final String requestedBy;
  final String rowCount;
  final String status;

  DataCenterExport({
    required this.datasetName,
    required this.expiresAt,
    required this.id,
    required this.requestedBy,
    required this.rowCount,
    required this.status
  });

  factory DataCenterExport.fromJson(Map<String, dynamic> json) {
    return DataCenterExport(
      datasetName: (() {
        final value = json['datasetName']?.toString();
        if (value == null) {
          throw FormatException('DataCenterExport.datasetName is required');
        }
        return value;
      })(),
      expiresAt: (() {
        if (!json.containsKey('expiresAt')) {
          throw FormatException('DataCenterExport.expiresAt is required');
        }
        final _sdkworkRequiredValue = json['expiresAt'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('DataCenterExport.expiresAt is required');
        }
        return value;
      })();
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('DataCenterExport.id is required');
        }
        return value;
      })(),
      requestedBy: (() {
        final value = json['requestedBy']?.toString();
        if (value == null) {
          throw FormatException('DataCenterExport.requestedBy is required');
        }
        return value;
      })(),
      rowCount: (() {
        final value = json['rowCount']?.toString();
        if (value == null) {
          throw FormatException('DataCenterExport.rowCount is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('DataCenterExport.status is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'datasetName': datasetName,
      'expiresAt': expiresAt,
      'id': id,
      'requestedBy': requestedBy,
      'rowCount': rowCount,
      'status': status,
    };
  }
}

class DataCenterExportPage {
  final List<DataCenterExport> items;
  final PageInfo pageInfo;

  DataCenterExportPage({
    required this.items,
    required this.pageInfo
  });

  factory DataCenterExportPage.fromJson(Map<String, dynamic> json) {
    return DataCenterExportPage(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('DataCenterExportPage.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : DataCenterExport.fromJson(map);
      })())
            .whereType<DataCenterExport>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('DataCenterExportPage.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class DataCenterExportsListResult {
  final int code;
  final dynamic data;
  final String traceId;

  DataCenterExportsListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory DataCenterExportsListResult.fromJson(Map<String, dynamic> json) {
    return DataCenterExportsListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('DataCenterExportsListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('DataCenterExportsListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class DataCenterOverview {
  final String pendingExports;
  final String sources;
  final String successRate;
  final String tables;
  final String todayInstances;

  DataCenterOverview({
    required this.pendingExports,
    required this.sources,
    required this.successRate,
    required this.tables,
    required this.todayInstances
  });

  factory DataCenterOverview.fromJson(Map<String, dynamic> json) {
    return DataCenterOverview(
      pendingExports: (() {
        final value = json['pendingExports']?.toString();
        if (value == null) {
          throw FormatException('DataCenterOverview.pendingExports is required');
        }
        return value;
      })(),
      sources: (() {
        final value = json['sources']?.toString();
        if (value == null) {
          throw FormatException('DataCenterOverview.sources is required');
        }
        return value;
      })(),
      successRate: (() {
        final value = json['successRate']?.toString();
        if (value == null) {
          throw FormatException('DataCenterOverview.successRate is required');
        }
        return value;
      })(),
      tables: (() {
        final value = json['tables']?.toString();
        if (value == null) {
          throw FormatException('DataCenterOverview.tables is required');
        }
        return value;
      })(),
      todayInstances: (() {
        final value = json['todayInstances']?.toString();
        if (value == null) {
          throw FormatException('DataCenterOverview.todayInstances is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'pendingExports': pendingExports,
      'sources': sources,
      'successRate': successRate,
      'tables': tables,
      'todayInstances': todayInstances,
    };
  }
}

class DataCenterSource {
  final String health;
  final String id;
  final String kind;
  final String? lastTestedAt;
  final String name;
  final String tableCount;

  DataCenterSource({
    required this.health,
    required this.id,
    required this.kind,
    required this.lastTestedAt,
    required this.name,
    required this.tableCount
  });

  factory DataCenterSource.fromJson(Map<String, dynamic> json) {
    return DataCenterSource(
      health: (() {
        final value = json['health']?.toString();
        if (value == null) {
          throw FormatException('DataCenterSource.health is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('DataCenterSource.id is required');
        }
        return value;
      })(),
      kind: (() {
        final value = json['kind']?.toString();
        if (value == null) {
          throw FormatException('DataCenterSource.kind is required');
        }
        return value;
      })(),
      lastTestedAt: (() {
        if (!json.containsKey('lastTestedAt')) {
          throw FormatException('DataCenterSource.lastTestedAt is required');
        }
        final _sdkworkRequiredValue = json['lastTestedAt'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('DataCenterSource.lastTestedAt is required');
        }
        return value;
      })();
      })(),
      name: (() {
        final value = json['name']?.toString();
        if (value == null) {
          throw FormatException('DataCenterSource.name is required');
        }
        return value;
      })(),
      tableCount: (() {
        final value = json['tableCount']?.toString();
        if (value == null) {
          throw FormatException('DataCenterSource.tableCount is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'health': health,
      'id': id,
      'kind': kind,
      'lastTestedAt': lastTestedAt,
      'name': name,
      'tableCount': tableCount,
    };
  }
}

class DataCenterSourcePage {
  final List<DataCenterSource> items;
  final PageInfo pageInfo;

  DataCenterSourcePage({
    required this.items,
    required this.pageInfo
  });

  factory DataCenterSourcePage.fromJson(Map<String, dynamic> json) {
    return DataCenterSourcePage(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('DataCenterSourcePage.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : DataCenterSource.fromJson(map);
      })())
            .whereType<DataCenterSource>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('DataCenterSourcePage.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class DataCenterTable {
  final int columnCount;
  final String id;
  final String kind;
  final String name;
  final String owner;
  final String rowCount;
  final String updatedAt;

  DataCenterTable({
    required this.columnCount,
    required this.id,
    required this.kind,
    required this.name,
    required this.owner,
    required this.rowCount,
    required this.updatedAt
  });

  factory DataCenterTable.fromJson(Map<String, dynamic> json) {
    return DataCenterTable(
      columnCount: (() {
        final value = json['columnCount'];
        if (value is! int) {
          throw FormatException('DataCenterTable.columnCount is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('DataCenterTable.id is required');
        }
        return value;
      })(),
      kind: (() {
        final value = json['kind']?.toString();
        if (value == null) {
          throw FormatException('DataCenterTable.kind is required');
        }
        return value;
      })(),
      name: (() {
        final value = json['name']?.toString();
        if (value == null) {
          throw FormatException('DataCenterTable.name is required');
        }
        return value;
      })(),
      owner: (() {
        final value = json['owner']?.toString();
        if (value == null) {
          throw FormatException('DataCenterTable.owner is required');
        }
        return value;
      })(),
      rowCount: (() {
        final value = json['rowCount']?.toString();
        if (value == null) {
          throw FormatException('DataCenterTable.rowCount is required');
        }
        return value;
      })(),
      updatedAt: (() {
        final value = json['updatedAt']?.toString();
        if (value == null) {
          throw FormatException('DataCenterTable.updatedAt is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'columnCount': columnCount,
      'id': id,
      'kind': kind,
      'name': name,
      'owner': owner,
      'rowCount': rowCount,
      'updatedAt': updatedAt,
    };
  }
}

class DataCenterTablePage {
  final List<DataCenterTable> items;
  final PageInfo pageInfo;

  DataCenterTablePage({
    required this.items,
    required this.pageInfo
  });

  factory DataCenterTablePage.fromJson(Map<String, dynamic> json) {
    return DataCenterTablePage(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('DataCenterTablePage.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : DataCenterTable.fromJson(map);
      })())
            .whereType<DataCenterTable>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('DataCenterTablePage.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class DataCenterTablesListResult {
  final int code;
  final dynamic data;
  final String traceId;

  DataCenterTablesListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory DataCenterTablesListResult.fromJson(Map<String, dynamic> json) {
    return DataCenterTablesListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('DataCenterTablesListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('DataCenterTablesListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class DataSourcesListResult {
  final int code;
  final dynamic data;
  final String traceId;

  DataSourcesListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory DataSourcesListResult.fromJson(Map<String, dynamic> json) {
    return DataSourcesListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('DataSourcesListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('DataSourcesListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class DefaultBucketsListResult {
  final int code;
  final dynamic data;
  final String traceId;

  DefaultBucketsListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory DefaultBucketsListResult.fromJson(Map<String, dynamic> json) {
    return DefaultBucketsListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('DefaultBucketsListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('DefaultBucketsListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class DefaultBucketsUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  DefaultBucketsUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory DefaultBucketsUpdateResult.fromJson(Map<String, dynamic> json) {
    return DefaultBucketsUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('DefaultBucketsUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('DefaultBucketsUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class DefaultRegionsCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  DefaultRegionsCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory DefaultRegionsCreateResult.fromJson(Map<String, dynamic> json) {
    return DefaultRegionsCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('DefaultRegionsCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('DefaultRegionsCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class DefaultRegionsListResult {
  final int code;
  final dynamic data;
  final String traceId;

  DefaultRegionsListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory DefaultRegionsListResult.fromJson(Map<String, dynamic> json) {
    return DefaultRegionsListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('DefaultRegionsListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('DefaultRegionsListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class DefaultRegionsUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  DefaultRegionsUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory DefaultRegionsUpdateResult.fromJson(Map<String, dynamic> json) {
    return DefaultRegionsUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('DefaultRegionsUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('DefaultRegionsUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class DefaultUpstreamAccountInitializationItem {
  final String accountCode;
  final String accountName;
  final List<String> groupCodes;
  final String status;
  final String supplierCode;
  final String supplierType;
  final String vendorCode;
  final String vendorName;

  DefaultUpstreamAccountInitializationItem({
    required this.accountCode,
    required this.accountName,
    required this.groupCodes,
    required this.status,
    required this.supplierCode,
    required this.supplierType,
    required this.vendorCode,
    required this.vendorName
  });

  factory DefaultUpstreamAccountInitializationItem.fromJson(Map<String, dynamic> json) {
    return DefaultUpstreamAccountInitializationItem(
      accountCode: (() {
        final value = json['accountCode']?.toString();
        if (value == null) {
          throw FormatException('DefaultUpstreamAccountInitializationItem.accountCode is required');
        }
        return value;
      })(),
      accountName: (() {
        final value = json['accountName']?.toString();
        if (value == null) {
          throw FormatException('DefaultUpstreamAccountInitializationItem.accountName is required');
        }
        return value;
      })(),
      groupCodes: (() {
        final list = _sdkworkAsList(json['groupCodes']);
        if (list == null) {
          throw FormatException('DefaultUpstreamAccountInitializationItem.groupCodes is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('DefaultUpstreamAccountInitializationItem.status is required');
        }
        return value;
      })(),
      supplierCode: (() {
        final value = json['supplierCode']?.toString();
        if (value == null) {
          throw FormatException('DefaultUpstreamAccountInitializationItem.supplierCode is required');
        }
        return value;
      })(),
      supplierType: (() {
        final value = json['supplierType']?.toString();
        if (value == null) {
          throw FormatException('DefaultUpstreamAccountInitializationItem.supplierType is required');
        }
        return value;
      })(),
      vendorCode: (() {
        final value = json['vendorCode']?.toString();
        if (value == null) {
          throw FormatException('DefaultUpstreamAccountInitializationItem.vendorCode is required');
        }
        return value;
      })(),
      vendorName: (() {
        final value = json['vendorName']?.toString();
        if (value == null) {
          throw FormatException('DefaultUpstreamAccountInitializationItem.vendorName is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accountCode': accountCode,
      'accountName': accountName,
      'groupCodes': groupCodes.map((item) => item).toList(),
      'status': status,
      'supplierCode': supplierCode,
      'supplierType': supplierType,
      'vendorCode': vendorCode,
      'vendorName': vendorName,
    };
  }
}

class DefaultUpstreamAccountsInitialization {
  final int accountsCreated;
  final int accountsSkipped;
  final int groupsCreated;
  final int groupsSkipped;
  final List<DefaultUpstreamAccountInitializationItem> items;
  final String locale;
  final int suppliersCreated;
  final int suppliersSkipped;
  final int suppliersTotal;
  final int suppliersUpdated;

  DefaultUpstreamAccountsInitialization({
    required this.accountsCreated,
    required this.accountsSkipped,
    required this.groupsCreated,
    required this.groupsSkipped,
    required this.items,
    required this.locale,
    required this.suppliersCreated,
    required this.suppliersSkipped,
    required this.suppliersTotal,
    required this.suppliersUpdated
  });

  factory DefaultUpstreamAccountsInitialization.fromJson(Map<String, dynamic> json) {
    return DefaultUpstreamAccountsInitialization(
      accountsCreated: (() {
        final value = json['accountsCreated'];
        if (value is! int) {
          throw FormatException('DefaultUpstreamAccountsInitialization.accountsCreated is required');
        }
        return value;
      })(),
      accountsSkipped: (() {
        final value = json['accountsSkipped'];
        if (value is! int) {
          throw FormatException('DefaultUpstreamAccountsInitialization.accountsSkipped is required');
        }
        return value;
      })(),
      groupsCreated: (() {
        final value = json['groupsCreated'];
        if (value is! int) {
          throw FormatException('DefaultUpstreamAccountsInitialization.groupsCreated is required');
        }
        return value;
      })(),
      groupsSkipped: (() {
        final value = json['groupsSkipped'];
        if (value is! int) {
          throw FormatException('DefaultUpstreamAccountsInitialization.groupsSkipped is required');
        }
        return value;
      })(),
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('DefaultUpstreamAccountsInitialization.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : DefaultUpstreamAccountInitializationItem.fromJson(map);
      })())
            .whereType<DefaultUpstreamAccountInitializationItem>()
            .toList();
      })(),
      locale: (() {
        final value = json['locale']?.toString();
        if (value == null) {
          throw FormatException('DefaultUpstreamAccountsInitialization.locale is required');
        }
        return value;
      })(),
      suppliersCreated: (() {
        final value = json['suppliersCreated'];
        if (value is! int) {
          throw FormatException('DefaultUpstreamAccountsInitialization.suppliersCreated is required');
        }
        return value;
      })(),
      suppliersSkipped: (() {
        final value = json['suppliersSkipped'];
        if (value is! int) {
          throw FormatException('DefaultUpstreamAccountsInitialization.suppliersSkipped is required');
        }
        return value;
      })(),
      suppliersTotal: (() {
        final value = json['suppliersTotal'];
        if (value is! int) {
          throw FormatException('DefaultUpstreamAccountsInitialization.suppliersTotal is required');
        }
        return value;
      })(),
      suppliersUpdated: (() {
        final value = json['suppliersUpdated'];
        if (value is! int) {
          throw FormatException('DefaultUpstreamAccountsInitialization.suppliersUpdated is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accountsCreated': accountsCreated,
      'accountsSkipped': accountsSkipped,
      'groupsCreated': groupsCreated,
      'groupsSkipped': groupsSkipped,
      'items': items.map((item) => item.toJson()).toList(),
      'locale': locale,
      'suppliersCreated': suppliersCreated,
      'suppliersSkipped': suppliersSkipped,
      'suppliersTotal': suppliersTotal,
      'suppliersUpdated': suppliersUpdated,
    };
  }
}

class DiscoverUpstreamAccountModelsRequest {
  final String? accountId;
  final String? apiKey;
  final String authMethodCode;
  final String baseUrl;
  final String supplierId;
  final int? timeoutMs;

  DiscoverUpstreamAccountModelsRequest({
    this.accountId,
    this.apiKey,
    required this.authMethodCode,
    required this.baseUrl,
    required this.supplierId,
    this.timeoutMs
  });

  factory DiscoverUpstreamAccountModelsRequest.fromJson(Map<String, dynamic> json) {
    return DiscoverUpstreamAccountModelsRequest(
      accountId: json['accountId']?.toString(),
      apiKey: json['apiKey']?.toString(),
      authMethodCode: (() {
        final value = json['authMethodCode']?.toString();
        if (value == null) {
          throw FormatException('DiscoverUpstreamAccountModelsRequest.authMethodCode is required');
        }
        return value;
      })(),
      baseUrl: (() {
        final value = json['baseUrl']?.toString();
        if (value == null) {
          throw FormatException('DiscoverUpstreamAccountModelsRequest.baseUrl is required');
        }
        return value;
      })(),
      supplierId: (() {
        final value = json['supplierId']?.toString();
        if (value == null) {
          throw FormatException('DiscoverUpstreamAccountModelsRequest.supplierId is required');
        }
        return value;
      })(),
      timeoutMs: json['timeoutMs'] is int ? json['timeoutMs'] : null
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accountId': accountId,
      'apiKey': apiKey,
      'authMethodCode': authMethodCode,
      'baseUrl': baseUrl,
      'supplierId': supplierId,
      'timeoutMs': timeoutMs,
    };
  }
}

class DiscoverUpstreamAccountModelsResponse {
  final String? accountId;
  final String authMethodCode;
  final String baseUrl;
  final String discoveredAt;
  final String latencyMs;
  final List<String> models;
  final int statusCode;
  final String supplierCode;
  final String supplierId;

  DiscoverUpstreamAccountModelsResponse({
    required this.accountId,
    required this.authMethodCode,
    required this.baseUrl,
    required this.discoveredAt,
    required this.latencyMs,
    required this.models,
    required this.statusCode,
    required this.supplierCode,
    required this.supplierId
  });

  factory DiscoverUpstreamAccountModelsResponse.fromJson(Map<String, dynamic> json) {
    return DiscoverUpstreamAccountModelsResponse(
      accountId: (() {
        if (!json.containsKey('accountId')) {
          throw FormatException('DiscoverUpstreamAccountModelsResponse.accountId is required');
        }
        final _sdkworkRequiredValue = json['accountId'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('DiscoverUpstreamAccountModelsResponse.accountId is required');
        }
        return value;
      })();
      })(),
      authMethodCode: (() {
        final value = json['authMethodCode']?.toString();
        if (value == null) {
          throw FormatException('DiscoverUpstreamAccountModelsResponse.authMethodCode is required');
        }
        return value;
      })(),
      baseUrl: (() {
        final value = json['baseUrl']?.toString();
        if (value == null) {
          throw FormatException('DiscoverUpstreamAccountModelsResponse.baseUrl is required');
        }
        return value;
      })(),
      discoveredAt: (() {
        final value = json['discoveredAt']?.toString();
        if (value == null) {
          throw FormatException('DiscoverUpstreamAccountModelsResponse.discoveredAt is required');
        }
        return value;
      })(),
      latencyMs: (() {
        final value = json['latencyMs']?.toString();
        if (value == null) {
          throw FormatException('DiscoverUpstreamAccountModelsResponse.latencyMs is required');
        }
        return value;
      })(),
      models: (() {
        final list = _sdkworkAsList(json['models']);
        if (list == null) {
          throw FormatException('DiscoverUpstreamAccountModelsResponse.models is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      statusCode: (() {
        final value = json['statusCode'];
        if (value is! int) {
          throw FormatException('DiscoverUpstreamAccountModelsResponse.statusCode is required');
        }
        return value;
      })(),
      supplierCode: (() {
        final value = json['supplierCode']?.toString();
        if (value == null) {
          throw FormatException('DiscoverUpstreamAccountModelsResponse.supplierCode is required');
        }
        return value;
      })(),
      supplierId: (() {
        final value = json['supplierId']?.toString();
        if (value == null) {
          throw FormatException('DiscoverUpstreamAccountModelsResponse.supplierId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accountId': accountId,
      'authMethodCode': authMethodCode,
      'baseUrl': baseUrl,
      'discoveredAt': discoveredAt,
      'latencyMs': latencyMs,
      'models': models.map((item) => item).toList(),
      'statusCode': statusCode,
      'supplierCode': supplierCode,
      'supplierId': supplierId,
    };
  }
}

class ExchangeRuleMutationRequest {
  final String rate;
  final String sourceAssetType;
  final String? status;
  final String targetAssetType;

  ExchangeRuleMutationRequest({
    required this.rate,
    required this.sourceAssetType,
    this.status,
    required this.targetAssetType
  });

  factory ExchangeRuleMutationRequest.fromJson(Map<String, dynamic> json) {
    return ExchangeRuleMutationRequest(
      rate: (() {
        final value = json['rate']?.toString();
        if (value == null) {
          throw FormatException('ExchangeRuleMutationRequest.rate is required');
        }
        return value;
      })(),
      sourceAssetType: (() {
        final value = json['sourceAssetType']?.toString();
        if (value == null) {
          throw FormatException('ExchangeRuleMutationRequest.sourceAssetType is required');
        }
        return value;
      })(),
      status: json['status']?.toString(),
      targetAssetType: (() {
        final value = json['targetAssetType']?.toString();
        if (value == null) {
          throw FormatException('ExchangeRuleMutationRequest.targetAssetType is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'rate': rate,
      'sourceAssetType': sourceAssetType,
      'status': status,
      'targetAssetType': targetAssetType,
    };
  }
}

class ExchangeRulesListResult {
  final int code;
  final dynamic data;
  final String traceId;

  ExchangeRulesListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ExchangeRulesListResult.fromJson(Map<String, dynamic> json) {
    return ExchangeRulesListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ExchangeRulesListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ExchangeRulesListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ExchangeRulesUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  ExchangeRulesUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ExchangeRulesUpdateResult.fromJson(Map<String, dynamic> json) {
    return ExchangeRulesUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ExchangeRulesUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ExchangeRulesUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ExplainUpstreamAccountGroupRouteRequest {
  final String? apiCode;
  final String apiKeyId;
  final String? billingMeter;
  final String? capability;
  final String? catalogKey;
  final String? model;
  final String resourceCode;
  final String? routeKey;

  ExplainUpstreamAccountGroupRouteRequest({
    this.apiCode,
    required this.apiKeyId,
    this.billingMeter,
    this.capability,
    this.catalogKey,
    this.model,
    required this.resourceCode,
    this.routeKey
  });

  factory ExplainUpstreamAccountGroupRouteRequest.fromJson(Map<String, dynamic> json) {
    return ExplainUpstreamAccountGroupRouteRequest(
      apiCode: json['apiCode']?.toString(),
      apiKeyId: (() {
        final value = json['apiKeyId']?.toString();
        if (value == null) {
          throw FormatException('ExplainUpstreamAccountGroupRouteRequest.apiKeyId is required');
        }
        return value;
      })(),
      billingMeter: json['billingMeter']?.toString(),
      capability: json['capability']?.toString(),
      catalogKey: json['catalogKey']?.toString(),
      model: json['model']?.toString(),
      resourceCode: (() {
        final value = json['resourceCode']?.toString();
        if (value == null) {
          throw FormatException('ExplainUpstreamAccountGroupRouteRequest.resourceCode is required');
        }
        return value;
      })(),
      routeKey: json['routeKey']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'apiCode': apiCode,
      'apiKeyId': apiKeyId,
      'billingMeter': billingMeter,
      'capability': capability,
      'catalogKey': catalogKey,
      'model': model,
      'resourceCode': resourceCode,
      'routeKey': routeKey,
    };
  }
}

class FieldError {
  final int? code;
  final String field;
  final String? i18nKey;
  final String message;
  final Map<String, dynamic>? params;

  FieldError({
    this.code,
    required this.field,
    this.i18nKey,
    required this.message,
    this.params
  });

  factory FieldError.fromJson(Map<String, dynamic> json) {
    return FieldError(
      code: json['code'] is int ? json['code'] : null,
      field: (() {
        final value = json['field']?.toString();
        if (value == null) {
          throw FormatException('FieldError.field is required');
        }
        return value;
      })(),
      i18nKey: json['i18nKey']?.toString(),
      message: (() {
        final value = json['message']?.toString();
        if (value == null) {
          throw FormatException('FieldError.message is required');
        }
        return value;
      })(),
      params: (() {
        final map = _sdkworkAsMap(json['params']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'field': field,
      'i18nKey': i18nKey,
      'message': message,
      'params': params?.map((key, item) => MapEntry(key, item)),
    };
  }
}

class FirewallRuleItem {
  final String id;
  final String reason;
  final String time;
  final String type;
  final String value;

  FirewallRuleItem({
    required this.id,
    required this.reason,
    required this.time,
    required this.type,
    required this.value
  });

  factory FirewallRuleItem.fromJson(Map<String, dynamic> json) {
    return FirewallRuleItem(
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('FirewallRuleItem.id is required');
        }
        return value;
      })(),
      reason: (() {
        final value = json['reason']?.toString();
        if (value == null) {
          throw FormatException('FirewallRuleItem.reason is required');
        }
        return value;
      })(),
      time: (() {
        final value = json['time']?.toString();
        if (value == null) {
          throw FormatException('FirewallRuleItem.time is required');
        }
        return value;
      })(),
      type: (() {
        final value = json['type']?.toString();
        if (value == null) {
          throw FormatException('FirewallRuleItem.type is required');
        }
        return value;
      })(),
      value: (() {
        final value = json['value']?.toString();
        if (value == null) {
          throw FormatException('FirewallRuleItem.value is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'id': id,
      'reason': reason,
      'time': time,
      'type': type,
      'value': value,
    };
  }
}

class FirewallRulePage {
  final List<Map<String, dynamic>> items;
  final PageInfo pageInfo;

  FirewallRulePage({
    required this.items,
    required this.pageInfo
  });

  factory FirewallRulePage.fromJson(Map<String, dynamic> json) {
    return FirewallRulePage(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('FirewallRulePage.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, nestedItem) {
          final deserialized = nestedItem?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })())
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('FirewallRulePage.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.map((key, nestedItem) => MapEntry(key, nestedItem))).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class FirewallsRulesCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  FirewallsRulesCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory FirewallsRulesCreateResult.fromJson(Map<String, dynamic> json) {
    return FirewallsRulesCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('FirewallsRulesCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('FirewallsRulesCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class FirewallsRulesListResult {
  final int code;
  final dynamic data;
  final String traceId;

  FirewallsRulesListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory FirewallsRulesListResult.fromJson(Map<String, dynamic> json) {
    return FirewallsRulesListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('FirewallsRulesListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('FirewallsRulesListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class GcJobsCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  GcJobsCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory GcJobsCreateResult.fromJson(Map<String, dynamic> json) {
    return GcJobsCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('GcJobsCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('GcJobsCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class GcJobsListResult {
  final int code;
  final dynamic data;
  final String traceId;

  GcJobsListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory GcJobsListResult.fromJson(Map<String, dynamic> json) {
    return GcJobsListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('GcJobsListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('GcJobsListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class InitializeDefaultUpstreamAccountsRequest {
  final String? locale;

  InitializeDefaultUpstreamAccountsRequest({
    this.locale
  });

  factory InitializeDefaultUpstreamAccountsRequest.fromJson(Map<String, dynamic> json) {
    return InitializeDefaultUpstreamAccountsRequest(
      locale: json['locale']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'locale': locale,
    };
  }
}

class InitializeDefaultUpstreamAccountsResponse {
  final DefaultUpstreamAccountsInitialization item;

  InitializeDefaultUpstreamAccountsResponse({
    required this.item
  });

  factory InitializeDefaultUpstreamAccountsResponse.fromJson(Map<String, dynamic> json) {
    return InitializeDefaultUpstreamAccountsResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('InitializeDefaultUpstreamAccountsResponse.item is required');
        }
        return DefaultUpstreamAccountsInitialization.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class InitializeOfficialUpstreamAccountGroupsRequest {
  final bool? dryRun;
  final String? locale;

  InitializeOfficialUpstreamAccountGroupsRequest({
    this.dryRun,
    this.locale
  });

  factory InitializeOfficialUpstreamAccountGroupsRequest.fromJson(Map<String, dynamic> json) {
    return InitializeOfficialUpstreamAccountGroupsRequest(
      dryRun: json['dryRun'] is bool ? json['dryRun'] : null,
      locale: json['locale']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'dryRun': dryRun,
      'locale': locale,
    };
  }
}

class InitializeOfficialUpstreamAccountGroupsResponse {
  final OfficialUpstreamAccountGroupsInitialization item;

  InitializeOfficialUpstreamAccountGroupsResponse({
    required this.item
  });

  factory InitializeOfficialUpstreamAccountGroupsResponse.fromJson(Map<String, dynamic> json) {
    return InitializeOfficialUpstreamAccountGroupsResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('InitializeOfficialUpstreamAccountGroupsResponse.item is required');
        }
        return OfficialUpstreamAccountGroupsInitialization.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class InstallationStatusResponse {
  final String catalogSource;
  final String catalogVersion;
  final bool changed;
  final String environment;
  final bool externalCatalog;
  final String lastCatalogRefreshStatus;
  final String schemaVersion;
  final String seedProfile;
  final String status;

  InstallationStatusResponse({
    required this.catalogSource,
    required this.catalogVersion,
    required this.changed,
    required this.environment,
    required this.externalCatalog,
    required this.lastCatalogRefreshStatus,
    required this.schemaVersion,
    required this.seedProfile,
    required this.status
  });

  factory InstallationStatusResponse.fromJson(Map<String, dynamic> json) {
    return InstallationStatusResponse(
      catalogSource: (() {
        final value = json['catalogSource']?.toString();
        if (value == null) {
          throw FormatException('InstallationStatusResponse.catalogSource is required');
        }
        return value;
      })(),
      catalogVersion: (() {
        final value = json['catalogVersion']?.toString();
        if (value == null) {
          throw FormatException('InstallationStatusResponse.catalogVersion is required');
        }
        return value;
      })(),
      changed: (() {
        final value = json['changed'];
        if (value is! bool) {
          throw FormatException('InstallationStatusResponse.changed is required');
        }
        return value;
      })(),
      environment: (() {
        final value = json['environment']?.toString();
        if (value == null) {
          throw FormatException('InstallationStatusResponse.environment is required');
        }
        return value;
      })(),
      externalCatalog: (() {
        final value = json['externalCatalog'];
        if (value is! bool) {
          throw FormatException('InstallationStatusResponse.externalCatalog is required');
        }
        return value;
      })(),
      lastCatalogRefreshStatus: (() {
        final value = json['lastCatalogRefreshStatus']?.toString();
        if (value == null) {
          throw FormatException('InstallationStatusResponse.lastCatalogRefreshStatus is required');
        }
        return value;
      })(),
      schemaVersion: (() {
        final value = json['schemaVersion']?.toString();
        if (value == null) {
          throw FormatException('InstallationStatusResponse.schemaVersion is required');
        }
        return value;
      })(),
      seedProfile: (() {
        final value = json['seedProfile']?.toString();
        if (value == null) {
          throw FormatException('InstallationStatusResponse.seedProfile is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('InstallationStatusResponse.status is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'catalogSource': catalogSource,
      'catalogVersion': catalogVersion,
      'changed': changed,
      'environment': environment,
      'externalCatalog': externalCatalog,
      'lastCatalogRefreshStatus': lastCatalogRefreshStatus,
      'schemaVersion': schemaVersion,
      'seedProfile': seedProfile,
      'status': status,
    };
  }
}

class InstallationStatusRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  InstallationStatusRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory InstallationStatusRetrieveResult.fromJson(Map<String, dynamic> json) {
    return InstallationStatusRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('InstallationStatusRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('InstallationStatusRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class IpLimitRuleItem {
  final String blockDuration;
  final String id;
  final double rpm;
  final double rps;
  final String ruleName;
  final String status;
  final String targetIp;

  IpLimitRuleItem({
    required this.blockDuration,
    required this.id,
    required this.rpm,
    required this.rps,
    required this.ruleName,
    required this.status,
    required this.targetIp
  });

  factory IpLimitRuleItem.fromJson(Map<String, dynamic> json) {
    return IpLimitRuleItem(
      blockDuration: (() {
        final value = json['blockDuration']?.toString();
        if (value == null) {
          throw FormatException('IpLimitRuleItem.blockDuration is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('IpLimitRuleItem.id is required');
        }
        return value;
      })(),
      rpm: (() {
        final value = json['rpm'];
        if (value is! num) {
          throw FormatException('IpLimitRuleItem.rpm is required');
        }
        return value.toDouble();
      })(),
      rps: (() {
        final value = json['rps'];
        if (value is! num) {
          throw FormatException('IpLimitRuleItem.rps is required');
        }
        return value.toDouble();
      })(),
      ruleName: (() {
        final value = json['ruleName']?.toString();
        if (value == null) {
          throw FormatException('IpLimitRuleItem.ruleName is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('IpLimitRuleItem.status is required');
        }
        return value;
      })(),
      targetIp: (() {
        final value = json['targetIp']?.toString();
        if (value == null) {
          throw FormatException('IpLimitRuleItem.targetIp is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'blockDuration': blockDuration,
      'id': id,
      'rpm': rpm,
      'rps': rps,
      'ruleName': ruleName,
      'status': status,
      'targetIp': targetIp,
    };
  }
}

class IpLimitRulePage {
  final List<Map<String, dynamic>> items;
  final PageInfo pageInfo;

  IpLimitRulePage({
    required this.items,
    required this.pageInfo
  });

  factory IpLimitRulePage.fromJson(Map<String, dynamic> json) {
    return IpLimitRulePage(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('IpLimitRulePage.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, nestedItem) {
          final deserialized = nestedItem?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })())
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('IpLimitRulePage.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.map((key, nestedItem) => MapEntry(key, nestedItem))).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class LlmProtocolConfig {
  final String baseUrl;
  final String protocolCode;

  LlmProtocolConfig({
    required this.baseUrl,
    required this.protocolCode
  });

  factory LlmProtocolConfig.fromJson(Map<String, dynamic> json) {
    return LlmProtocolConfig(
      baseUrl: (() {
        final value = json['baseUrl']?.toString();
        if (value == null) {
          throw FormatException('LlmProtocolConfig.baseUrl is required');
        }
        return value;
      })(),
      protocolCode: (() {
        final value = json['protocolCode']?.toString();
        if (value == null) {
          throw FormatException('LlmProtocolConfig.protocolCode is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'baseUrl': baseUrl,
      'protocolCode': protocolCode,
    };
  }
}

class MediaAccess {
  final String? expiresAt;
  final String visibility;

  MediaAccess({
    this.expiresAt,
    required this.visibility
  });

  factory MediaAccess.fromJson(Map<String, dynamic> json) {
    return MediaAccess(
      expiresAt: json['expiresAt']?.toString(),
      visibility: (() {
        final value = json['visibility']?.toString();
        if (value == null) {
          throw FormatException('MediaAccess.visibility is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'expiresAt': expiresAt,
      'visibility': visibility,
    };
  }
}

class MediaAiProvenance {
  final String? generationTaskId;
  final String? model;
  final String? moderationStatus;
  final String? promptId;
  final String? provenance;
  final String? provider;
  final List<String>? safetyLabels;
  final String? seed;
  final List<String>? sourceMediaIds;

  MediaAiProvenance({
    this.generationTaskId,
    this.model,
    this.moderationStatus,
    this.promptId,
    this.provenance,
    this.provider,
    this.safetyLabels,
    this.seed,
    this.sourceMediaIds
  });

  factory MediaAiProvenance.fromJson(Map<String, dynamic> json) {
    return MediaAiProvenance(
      generationTaskId: json['generationTaskId']?.toString(),
      model: json['model']?.toString(),
      moderationStatus: json['moderationStatus']?.toString(),
      promptId: json['promptId']?.toString(),
      provenance: json['provenance']?.toString(),
      provider: json['provider']?.toString(),
      safetyLabels: (() {
        final list = _sdkworkAsList(json['safetyLabels']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      seed: json['seed']?.toString(),
      sourceMediaIds: (() {
        final list = _sdkworkAsList(json['sourceMediaIds']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'generationTaskId': generationTaskId,
      'model': model,
      'moderationStatus': moderationStatus,
      'promptId': promptId,
      'provenance': provenance,
      'provider': provider,
      'safetyLabels': safetyLabels?.map((item) => item).toList(),
      'seed': seed,
      'sourceMediaIds': sourceMediaIds?.map((item) => item).toList(),
    };
  }
}

class MediaChecksum {
  final String algorithm;
  final String value;

  MediaChecksum({
    required this.algorithm,
    required this.value
  });

  factory MediaChecksum.fromJson(Map<String, dynamic> json) {
    return MediaChecksum(
      algorithm: (() {
        final value = json['algorithm']?.toString();
        if (value == null) {
          throw FormatException('MediaChecksum.algorithm is required');
        }
        return value;
      })(),
      value: (() {
        final value = json['value']?.toString();
        if (value == null) {
          throw FormatException('MediaChecksum.value is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'algorithm': algorithm,
      'value': value,
    };
  }
}

class MediaResource {
  final MediaAccess? access;
  final MediaAiProvenance? ai;
  final String? altText;
  final String? bucketId;
  final MediaChecksum? checksum;
  final double? durationSeconds;
  final String? fileName;
  final int? height;
  final String? id;
  final String kind;
  final Map<String, dynamic>? metadata;
  final String? mimeType;
  final String? objectBlobId;
  final String? objectKey;
  final String? objectVersion;
  final MediaResource? poster;
  final String? publicUrl;
  final String? sizeBytes;
  final String source;
  final List<MediaResource>? thumbnails;
  final String? title;
  final String? uri;
  final String? url;
  final List<MediaResource>? variants;
  final int? width;

  MediaResource({
    this.access,
    this.ai,
    this.altText,
    this.bucketId,
    this.checksum,
    this.durationSeconds,
    this.fileName,
    this.height,
    this.id,
    required this.kind,
    this.metadata,
    this.mimeType,
    this.objectBlobId,
    this.objectKey,
    this.objectVersion,
    this.poster,
    this.publicUrl,
    this.sizeBytes,
    required this.source,
    this.thumbnails,
    this.title,
    this.uri,
    this.url,
    this.variants,
    this.width
  });

  factory MediaResource.fromJson(Map<String, dynamic> json) {
    return MediaResource(
      access: (() {
        final map = _sdkworkAsMap(json['access']);
        return map == null ? null : MediaAccess.fromJson(map);
      })(),
      ai: (() {
        final map = _sdkworkAsMap(json['ai']);
        return map == null ? null : MediaAiProvenance.fromJson(map);
      })(),
      altText: json['altText']?.toString(),
      bucketId: json['bucketId']?.toString(),
      checksum: (() {
        final map = _sdkworkAsMap(json['checksum']);
        return map == null ? null : MediaChecksum.fromJson(map);
      })(),
      durationSeconds: json['durationSeconds'] is num ? json['durationSeconds'].toDouble() : null,
      fileName: json['fileName']?.toString(),
      height: json['height'] is int ? json['height'] : null,
      id: json['id']?.toString(),
      kind: (() {
        final value = json['kind']?.toString();
        if (value == null) {
          throw FormatException('MediaResource.kind is required');
        }
        return value;
      })(),
      metadata: (() {
        final map = _sdkworkAsMap(json['metadata']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      mimeType: json['mimeType']?.toString(),
      objectBlobId: json['objectBlobId']?.toString(),
      objectKey: json['objectKey']?.toString(),
      objectVersion: json['objectVersion']?.toString(),
      poster: (() {
        final map = _sdkworkAsMap(json['poster']);
        return map == null ? null : MediaResource.fromJson(map);
      })(),
      publicUrl: json['publicUrl']?.toString(),
      sizeBytes: json['sizeBytes']?.toString(),
      source: (() {
        final value = json['source']?.toString();
        if (value == null) {
          throw FormatException('MediaResource.source is required');
        }
        return value;
      })(),
      thumbnails: (() {
        final list = _sdkworkAsList(json['thumbnails']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : MediaResource.fromJson(map);
      })())
            .whereType<MediaResource>()
            .toList();
      })(),
      title: json['title']?.toString(),
      uri: json['uri']?.toString(),
      url: json['url']?.toString(),
      variants: (() {
        final list = _sdkworkAsList(json['variants']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : MediaResource.fromJson(map);
      })())
            .whereType<MediaResource>()
            .toList();
      })(),
      width: json['width'] is int ? json['width'] : null
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'access': access?.toJson(),
      'ai': ai?.toJson(),
      'altText': altText,
      'bucketId': bucketId,
      'checksum': checksum?.toJson(),
      'durationSeconds': durationSeconds,
      'fileName': fileName,
      'height': height,
      'id': id,
      'kind': kind,
      'metadata': metadata?.map((key, item) => MapEntry(key, item)),
      'mimeType': mimeType,
      'objectBlobId': objectBlobId,
      'objectKey': objectKey,
      'objectVersion': objectVersion,
      'poster': poster?.toJson(),
      'publicUrl': publicUrl,
      'sizeBytes': sizeBytes,
      'source': source,
      'thumbnails': thumbnails?.map((item) => item.toJson()).toList(),
      'title': title,
      'uri': uri,
      'url': url,
      'variants': variants?.map((item) => item.toJson()).toList(),
      'width': width,
    };
  }
}

class ModelLimitRuleItem {
  final String accountGroup;
  final String accountGroupId;
  final String accountGroupName;
  final String id;
  final String model;
  final double rpm;
  final String status;
  final double tpm;

  ModelLimitRuleItem({
    required this.accountGroup,
    required this.accountGroupId,
    required this.accountGroupName,
    required this.id,
    required this.model,
    required this.rpm,
    required this.status,
    required this.tpm
  });

  factory ModelLimitRuleItem.fromJson(Map<String, dynamic> json) {
    return ModelLimitRuleItem(
      accountGroup: (() {
        final value = json['accountGroup']?.toString();
        if (value == null) {
          throw FormatException('ModelLimitRuleItem.accountGroup is required');
        }
        return value;
      })(),
      accountGroupId: (() {
        final value = json['accountGroupId']?.toString();
        if (value == null) {
          throw FormatException('ModelLimitRuleItem.accountGroupId is required');
        }
        return value;
      })(),
      accountGroupName: (() {
        final value = json['accountGroupName']?.toString();
        if (value == null) {
          throw FormatException('ModelLimitRuleItem.accountGroupName is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('ModelLimitRuleItem.id is required');
        }
        return value;
      })(),
      model: (() {
        final value = json['model']?.toString();
        if (value == null) {
          throw FormatException('ModelLimitRuleItem.model is required');
        }
        return value;
      })(),
      rpm: (() {
        final value = json['rpm'];
        if (value is! num) {
          throw FormatException('ModelLimitRuleItem.rpm is required');
        }
        return value.toDouble();
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('ModelLimitRuleItem.status is required');
        }
        return value;
      })(),
      tpm: (() {
        final value = json['tpm'];
        if (value is! num) {
          throw FormatException('ModelLimitRuleItem.tpm is required');
        }
        return value.toDouble();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accountGroup': accountGroup,
      'accountGroupId': accountGroupId,
      'accountGroupName': accountGroupName,
      'id': id,
      'model': model,
      'rpm': rpm,
      'status': status,
      'tpm': tpm,
    };
  }
}

class ModelLimitRulePage {
  final List<Map<String, dynamic>> items;
  final PageInfo pageInfo;

  ModelLimitRulePage({
    required this.items,
    required this.pageInfo
  });

  factory ModelLimitRulePage.fromJson(Map<String, dynamic> json) {
    return ModelLimitRulePage(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('ModelLimitRulePage.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, nestedItem) {
          final deserialized = nestedItem?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })())
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('ModelLimitRulePage.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.map((key, nestedItem) => MapEntry(key, nestedItem))).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class MonitorAlertPage {
  final List<Map<String, dynamic>> items;
  final PageInfo pageInfo;

  MonitorAlertPage({
    required this.items,
    required this.pageInfo
  });

  factory MonitorAlertPage.fromJson(Map<String, dynamic> json) {
    return MonitorAlertPage(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('MonitorAlertPage.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, nestedItem) {
          final deserialized = nestedItem?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })())
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('MonitorAlertPage.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.map((key, nestedItem) => MapEntry(key, nestedItem))).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class MonitorAlertsListResult {
  final int code;
  final dynamic data;
  final String traceId;

  MonitorAlertsListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory MonitorAlertsListResult.fromJson(Map<String, dynamic> json) {
    return MonitorAlertsListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('MonitorAlertsListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('MonitorAlertsListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class MonitorNodePage {
  final List<Map<String, dynamic>> items;
  final PageInfo pageInfo;

  MonitorNodePage({
    required this.items,
    required this.pageInfo
  });

  factory MonitorNodePage.fromJson(Map<String, dynamic> json) {
    return MonitorNodePage(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('MonitorNodePage.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, nestedItem) {
          final deserialized = nestedItem?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })())
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('MonitorNodePage.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.map((key, nestedItem) => MapEntry(key, nestedItem))).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class MonitorNodesListResult {
  final int code;
  final dynamic data;
  final String traceId;

  MonitorNodesListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory MonitorNodesListResult.fromJson(Map<String, dynamic> json) {
    return MonitorNodesListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('MonitorNodesListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('MonitorNodesListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class MonitorPerformanceListResult {
  final int code;
  final dynamic data;
  final String traceId;

  MonitorPerformanceListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory MonitorPerformanceListResult.fromJson(Map<String, dynamic> json) {
    return MonitorPerformanceListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('MonitorPerformanceListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('MonitorPerformanceListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class MonitorPerformancePage {
  final List<Map<String, dynamic>> items;
  final PageInfo pageInfo;

  MonitorPerformancePage({
    required this.items,
    required this.pageInfo
  });

  factory MonitorPerformancePage.fromJson(Map<String, dynamic> json) {
    return MonitorPerformancePage(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('MonitorPerformancePage.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, nestedItem) {
          final deserialized = nestedItem?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })())
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('MonitorPerformancePage.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.map((key, nestedItem) => MapEntry(key, nestedItem))).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class NoData {


  NoData();

  factory NoData.fromJson(Map<String, dynamic> json) {
    return NoData();
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{};
  }
}

class OfficialPricingCatalogResponse {
  final List<OfficialPricingValueFacet> currencies;
  final List<OfficialPricingGroupFacet> groups;
  final List<OfficialPricingRate> items;
  final List<OfficialPricingMeterFacet> meters;
  final PageInfo pageInfo;
  final List<OfficialPricingRegionFacet> regions;
  final List<OfficialPricingValueFacet> vendors;

  OfficialPricingCatalogResponse({
    required this.currencies,
    required this.groups,
    required this.items,
    required this.meters,
    required this.pageInfo,
    required this.regions,
    required this.vendors
  });

  factory OfficialPricingCatalogResponse.fromJson(Map<String, dynamic> json) {
    return OfficialPricingCatalogResponse(
      currencies: (() {
        final list = _sdkworkAsList(json['currencies']);
        if (list == null) {
          throw FormatException('OfficialPricingCatalogResponse.currencies is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : OfficialPricingValueFacet.fromJson(map);
      })())
            .whereType<OfficialPricingValueFacet>()
            .toList();
      })(),
      groups: (() {
        final list = _sdkworkAsList(json['groups']);
        if (list == null) {
          throw FormatException('OfficialPricingCatalogResponse.groups is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : OfficialPricingGroupFacet.fromJson(map);
      })())
            .whereType<OfficialPricingGroupFacet>()
            .toList();
      })(),
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('OfficialPricingCatalogResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : OfficialPricingRate.fromJson(map);
      })())
            .whereType<OfficialPricingRate>()
            .toList();
      })(),
      meters: (() {
        final list = _sdkworkAsList(json['meters']);
        if (list == null) {
          throw FormatException('OfficialPricingCatalogResponse.meters is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : OfficialPricingMeterFacet.fromJson(map);
      })())
            .whereType<OfficialPricingMeterFacet>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('OfficialPricingCatalogResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })(),
      regions: (() {
        final list = _sdkworkAsList(json['regions']);
        if (list == null) {
          throw FormatException('OfficialPricingCatalogResponse.regions is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : OfficialPricingRegionFacet.fromJson(map);
      })())
            .whereType<OfficialPricingRegionFacet>()
            .toList();
      })(),
      vendors: (() {
        final list = _sdkworkAsList(json['vendors']);
        if (list == null) {
          throw FormatException('OfficialPricingCatalogResponse.vendors is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : OfficialPricingValueFacet.fromJson(map);
      })())
            .whereType<OfficialPricingValueFacet>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'currencies': currencies.map((item) => item.toJson()).toList(),
      'groups': groups.map((item) => item.toJson()).toList(),
      'items': items.map((item) => item.toJson()).toList(),
      'meters': meters.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
      'regions': regions.map((item) => item.toJson()).toList(),
      'vendors': vendors.map((item) => item.toJson()).toList(),
    };
  }
}

class OfficialPricingFormula {
  final String constantUnits;
  final String formulaCode;
  final String formulaVersion;
  final String? maximumUnits;
  final String? minimumUnits;
  final String quantityCoefficient;
  final List<OfficialPricingFormulaTerm> terms;

  OfficialPricingFormula({
    required this.constantUnits,
    required this.formulaCode,
    required this.formulaVersion,
    this.maximumUnits,
    this.minimumUnits,
    required this.quantityCoefficient,
    required this.terms
  });

  factory OfficialPricingFormula.fromJson(Map<String, dynamic> json) {
    return OfficialPricingFormula(
      constantUnits: (() {
        final value = json['constantUnits']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingFormula.constantUnits is required');
        }
        return value;
      })(),
      formulaCode: (() {
        final value = json['formulaCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingFormula.formulaCode is required');
        }
        return value;
      })(),
      formulaVersion: (() {
        final value = json['formulaVersion']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingFormula.formulaVersion is required');
        }
        return value;
      })(),
      maximumUnits: json['maximumUnits']?.toString(),
      minimumUnits: json['minimumUnits']?.toString(),
      quantityCoefficient: (() {
        final value = json['quantityCoefficient']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingFormula.quantityCoefficient is required');
        }
        return value;
      })(),
      terms: (() {
        final list = _sdkworkAsList(json['terms']);
        if (list == null) {
          throw FormatException('OfficialPricingFormula.terms is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : OfficialPricingFormulaTerm.fromJson(map);
      })())
            .whereType<OfficialPricingFormulaTerm>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'constantUnits': constantUnits,
      'formulaCode': formulaCode,
      'formulaVersion': formulaVersion,
      'maximumUnits': maximumUnits,
      'minimumUnits': minimumUnits,
      'quantityCoefficient': quantityCoefficient,
      'terms': terms.map((item) => item.toJson()).toList(),
    };
  }
}

class OfficialPricingFormulaTerm {
  final String coefficient;
  final String dimensionCode;
  final String termCode;

  OfficialPricingFormulaTerm({
    required this.coefficient,
    required this.dimensionCode,
    required this.termCode
  });

  factory OfficialPricingFormulaTerm.fromJson(Map<String, dynamic> json) {
    return OfficialPricingFormulaTerm(
      coefficient: (() {
        final value = json['coefficient']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingFormulaTerm.coefficient is required');
        }
        return value;
      })(),
      dimensionCode: (() {
        final value = json['dimensionCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingFormulaTerm.dimensionCode is required');
        }
        return value;
      })(),
      termCode: (() {
        final value = json['termCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingFormulaTerm.termCode is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'coefficient': coefficient,
      'dimensionCode': dimensionCode,
      'termCode': termCode,
    };
  }
}

class OfficialPricingGroupFacet {
  final String code;
  final String count;
  final String id;

  OfficialPricingGroupFacet({
    required this.code,
    required this.count,
    required this.id
  });

  factory OfficialPricingGroupFacet.fromJson(Map<String, dynamic> json) {
    return OfficialPricingGroupFacet(
      code: (() {
        final value = json['code']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingGroupFacet.code is required');
        }
        return value;
      })(),
      count: (() {
        final value = json['count']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingGroupFacet.count is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingGroupFacet.id is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'count': count,
      'id': id,
    };
  }
}

class OfficialPricingMeterFacet {
  final String code;
  final String count;
  final String displayName;
  final String id;
  final String unitCode;

  OfficialPricingMeterFacet({
    required this.code,
    required this.count,
    required this.displayName,
    required this.id,
    required this.unitCode
  });

  factory OfficialPricingMeterFacet.fromJson(Map<String, dynamic> json) {
    return OfficialPricingMeterFacet(
      code: (() {
        final value = json['code']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingMeterFacet.code is required');
        }
        return value;
      })(),
      count: (() {
        final value = json['count']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingMeterFacet.count is required');
        }
        return value;
      })(),
      displayName: (() {
        final value = json['displayName']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingMeterFacet.displayName is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingMeterFacet.id is required');
        }
        return value;
      })(),
      unitCode: (() {
        final value = json['unitCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingMeterFacet.unitCode is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'count': count,
      'displayName': displayName,
      'id': id,
      'unitCode': unitCode,
    };
  }
}

class OfficialPricingProductCatalogResponse {
  final List<OfficialPricingProductGroupFacet> groups;
  final List<OfficialPricingProductGroup> items;
  final PageInfo pageInfo;
  final List<OfficialPricingProductRegionFacet> regions;
  final List<OfficialPricingProductVendorFacet> vendors;

  OfficialPricingProductCatalogResponse({
    required this.groups,
    required this.items,
    required this.pageInfo,
    required this.regions,
    required this.vendors
  });

  factory OfficialPricingProductCatalogResponse.fromJson(Map<String, dynamic> json) {
    return OfficialPricingProductCatalogResponse(
      groups: (() {
        final list = _sdkworkAsList(json['groups']);
        if (list == null) {
          throw FormatException('OfficialPricingProductCatalogResponse.groups is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : OfficialPricingProductGroupFacet.fromJson(map);
      })())
            .whereType<OfficialPricingProductGroupFacet>()
            .toList();
      })(),
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('OfficialPricingProductCatalogResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : OfficialPricingProductGroup.fromJson(map);
      })())
            .whereType<OfficialPricingProductGroup>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('OfficialPricingProductCatalogResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })(),
      regions: (() {
        final list = _sdkworkAsList(json['regions']);
        if (list == null) {
          throw FormatException('OfficialPricingProductCatalogResponse.regions is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : OfficialPricingProductRegionFacet.fromJson(map);
      })())
            .whereType<OfficialPricingProductRegionFacet>()
            .toList();
      })(),
      vendors: (() {
        final list = _sdkworkAsList(json['vendors']);
        if (list == null) {
          throw FormatException('OfficialPricingProductCatalogResponse.vendors is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : OfficialPricingProductVendorFacet.fromJson(map);
      })())
            .whereType<OfficialPricingProductVendorFacet>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'groups': groups.map((item) => item.toJson()).toList(),
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
      'regions': regions.map((item) => item.toJson()).toList(),
      'vendors': vendors.map((item) => item.toJson()).toList(),
    };
  }
}

class OfficialPricingProductGroup {
  final List<OfficialPricingRegionOption> availableRegions;
  final String? catalogKey;
  final String currencyCode;
  final String defaultRegionCode;
  final List<String> groupCodes;
  final String groupKey;
  final String priceBookCode;
  final String priceBookVersion;
  final String productCode;
  final String productDisplayName;
  final String productKind;
  final String providerCode;
  final List<OfficialPricingRate> rates;
  final String regionCode;
  final bool regionFallback;
  final String resourceCode;
  final String resourceDisplayName;
  final String resourceType;
  final String vendorCode;

  OfficialPricingProductGroup({
    required this.availableRegions,
    this.catalogKey,
    required this.currencyCode,
    required this.defaultRegionCode,
    required this.groupCodes,
    required this.groupKey,
    required this.priceBookCode,
    required this.priceBookVersion,
    required this.productCode,
    required this.productDisplayName,
    required this.productKind,
    required this.providerCode,
    required this.rates,
    required this.regionCode,
    required this.regionFallback,
    required this.resourceCode,
    required this.resourceDisplayName,
    required this.resourceType,
    required this.vendorCode
  });

  factory OfficialPricingProductGroup.fromJson(Map<String, dynamic> json) {
    return OfficialPricingProductGroup(
      availableRegions: (() {
        final list = _sdkworkAsList(json['availableRegions']);
        if (list == null) {
          throw FormatException('OfficialPricingProductGroup.availableRegions is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : OfficialPricingRegionOption.fromJson(map);
      })())
            .whereType<OfficialPricingRegionOption>()
            .toList();
      })(),
      catalogKey: json['catalogKey']?.toString(),
      currencyCode: (() {
        final value = json['currencyCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductGroup.currencyCode is required');
        }
        return value;
      })(),
      defaultRegionCode: (() {
        final value = json['defaultRegionCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductGroup.defaultRegionCode is required');
        }
        return value;
      })(),
      groupCodes: (() {
        final list = _sdkworkAsList(json['groupCodes']);
        if (list == null) {
          throw FormatException('OfficialPricingProductGroup.groupCodes is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      groupKey: (() {
        final value = json['groupKey']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductGroup.groupKey is required');
        }
        return value;
      })(),
      priceBookCode: (() {
        final value = json['priceBookCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductGroup.priceBookCode is required');
        }
        return value;
      })(),
      priceBookVersion: (() {
        final value = json['priceBookVersion']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductGroup.priceBookVersion is required');
        }
        return value;
      })(),
      productCode: (() {
        final value = json['productCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductGroup.productCode is required');
        }
        return value;
      })(),
      productDisplayName: (() {
        final value = json['productDisplayName']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductGroup.productDisplayName is required');
        }
        return value;
      })(),
      productKind: (() {
        final value = json['productKind']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductGroup.productKind is required');
        }
        return value;
      })(),
      providerCode: (() {
        final value = json['providerCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductGroup.providerCode is required');
        }
        return value;
      })(),
      rates: (() {
        final list = _sdkworkAsList(json['rates']);
        if (list == null) {
          throw FormatException('OfficialPricingProductGroup.rates is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : OfficialPricingRate.fromJson(map);
      })())
            .whereType<OfficialPricingRate>()
            .toList();
      })(),
      regionCode: (() {
        final value = json['regionCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductGroup.regionCode is required');
        }
        return value;
      })(),
      regionFallback: (() {
        final value = json['regionFallback'];
        if (value is! bool) {
          throw FormatException('OfficialPricingProductGroup.regionFallback is required');
        }
        return value;
      })(),
      resourceCode: (() {
        final value = json['resourceCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductGroup.resourceCode is required');
        }
        return value;
      })(),
      resourceDisplayName: (() {
        final value = json['resourceDisplayName']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductGroup.resourceDisplayName is required');
        }
        return value;
      })(),
      resourceType: (() {
        final value = json['resourceType']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductGroup.resourceType is required');
        }
        return value;
      })(),
      vendorCode: (() {
        final value = json['vendorCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductGroup.vendorCode is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'availableRegions': availableRegions.map((item) => item.toJson()).toList(),
      'catalogKey': catalogKey,
      'currencyCode': currencyCode,
      'defaultRegionCode': defaultRegionCode,
      'groupCodes': groupCodes.map((item) => item).toList(),
      'groupKey': groupKey,
      'priceBookCode': priceBookCode,
      'priceBookVersion': priceBookVersion,
      'productCode': productCode,
      'productDisplayName': productDisplayName,
      'productKind': productKind,
      'providerCode': providerCode,
      'rates': rates.map((item) => item.toJson()).toList(),
      'regionCode': regionCode,
      'regionFallback': regionFallback,
      'resourceCode': resourceCode,
      'resourceDisplayName': resourceDisplayName,
      'resourceType': resourceType,
      'vendorCode': vendorCode,
    };
  }
}

class OfficialPricingProductGroupFacet {
  final String code;
  final String count;
  final String id;

  OfficialPricingProductGroupFacet({
    required this.code,
    required this.count,
    required this.id
  });

  factory OfficialPricingProductGroupFacet.fromJson(Map<String, dynamic> json) {
    return OfficialPricingProductGroupFacet(
      code: (() {
        final value = json['code']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductGroupFacet.code is required');
        }
        return value;
      })(),
      count: (() {
        final value = json['count']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductGroupFacet.count is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductGroupFacet.id is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'count': count,
      'id': id,
    };
  }
}

class OfficialPricingProductRegionFacet {
  final String code;
  final String count;
  final String id;

  OfficialPricingProductRegionFacet({
    required this.code,
    required this.count,
    required this.id
  });

  factory OfficialPricingProductRegionFacet.fromJson(Map<String, dynamic> json) {
    return OfficialPricingProductRegionFacet(
      code: (() {
        final value = json['code']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductRegionFacet.code is required');
        }
        return value;
      })(),
      count: (() {
        final value = json['count']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductRegionFacet.count is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductRegionFacet.id is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'count': count,
      'id': id,
    };
  }
}

class OfficialPricingProductVendorFacet {
  final String code;
  final String count;
  final String id;

  OfficialPricingProductVendorFacet({
    required this.code,
    required this.count,
    required this.id
  });

  factory OfficialPricingProductVendorFacet.fromJson(Map<String, dynamic> json) {
    return OfficialPricingProductVendorFacet(
      code: (() {
        final value = json['code']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductVendorFacet.code is required');
        }
        return value;
      })(),
      count: (() {
        final value = json['count']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductVendorFacet.count is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingProductVendorFacet.id is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'count': count,
      'id': id,
    };
  }
}

class OfficialPricingRate {
  final String? apiFormat;
  final String billability;
  final String calculationMode;
  final List<String>? capabilities;
  final String? catalogKey;
  final String chargeTiming;
  final List<OfficialPricingRateCondition> conditions;
  final String? contextTokens;
  final String currencyCode;
  final String effectiveFrom;
  final String? effectiveTo;
  final String? endpointCode;
  final OfficialPricingFormula? formula;
  final List<String> groupCodes;
  final List<String>? inputModalities;
  final String? maxInputTokens;
  final String? maxOutputTokens;
  final String meterCode;
  final String meterDisplayName;
  final String minimumQuantity;
  final String operationCode;
  final String operationDisplayName;
  final String operationKind;
  final List<String>? outputModalities;
  final String priceBookCode;
  final String priceBookVersion;
  final int? priority;
  final String productCode;
  final String productDisplayName;
  final String productKind;
  final String providerCode;
  final String quantityAggregation;
  final String quantityKind;
  final String? quantityStep;
  final String rateCode;
  final String rateHash;
  final String? rateVariant;
  final String regionCode;
  final String resourceCode;
  final String resourceType;
  final Map<String, dynamic>? schedule;
  final String sourceObservedAt;
  final String sourceUrl;
  final bool? supportsJsonSchema;
  final bool? supportsStreaming;
  final bool? supportsTools;
  final List<OfficialPricingRateTier> tiers;
  final String unitCode;
  final String unitPrice;
  final String unitSize;
  final List<String>? usageScopes;
  final String vendorCode;

  OfficialPricingRate({
    this.apiFormat,
    required this.billability,
    required this.calculationMode,
    this.capabilities,
    this.catalogKey,
    required this.chargeTiming,
    required this.conditions,
    this.contextTokens,
    required this.currencyCode,
    required this.effectiveFrom,
    this.effectiveTo,
    this.endpointCode,
    this.formula,
    required this.groupCodes,
    this.inputModalities,
    this.maxInputTokens,
    this.maxOutputTokens,
    required this.meterCode,
    required this.meterDisplayName,
    required this.minimumQuantity,
    required this.operationCode,
    required this.operationDisplayName,
    required this.operationKind,
    this.outputModalities,
    required this.priceBookCode,
    required this.priceBookVersion,
    this.priority,
    required this.productCode,
    required this.productDisplayName,
    required this.productKind,
    required this.providerCode,
    required this.quantityAggregation,
    required this.quantityKind,
    this.quantityStep,
    required this.rateCode,
    required this.rateHash,
    this.rateVariant,
    required this.regionCode,
    required this.resourceCode,
    required this.resourceType,
    this.schedule,
    required this.sourceObservedAt,
    required this.sourceUrl,
    this.supportsJsonSchema,
    this.supportsStreaming,
    this.supportsTools,
    required this.tiers,
    required this.unitCode,
    required this.unitPrice,
    required this.unitSize,
    this.usageScopes,
    required this.vendorCode
  });

  factory OfficialPricingRate.fromJson(Map<String, dynamic> json) {
    return OfficialPricingRate(
      apiFormat: json['apiFormat']?.toString(),
      billability: (() {
        final value = json['billability']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.billability is required');
        }
        return value;
      })(),
      calculationMode: (() {
        final value = json['calculationMode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.calculationMode is required');
        }
        return value;
      })(),
      capabilities: (() {
        final list = _sdkworkAsList(json['capabilities']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      catalogKey: json['catalogKey']?.toString(),
      chargeTiming: (() {
        final value = json['chargeTiming']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.chargeTiming is required');
        }
        return value;
      })(),
      conditions: (() {
        final list = _sdkworkAsList(json['conditions']);
        if (list == null) {
          throw FormatException('OfficialPricingRate.conditions is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : OfficialPricingRateCondition.fromJson(map);
      })())
            .whereType<OfficialPricingRateCondition>()
            .toList();
      })(),
      contextTokens: json['contextTokens']?.toString(),
      currencyCode: (() {
        final value = json['currencyCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.currencyCode is required');
        }
        return value;
      })(),
      effectiveFrom: (() {
        final value = json['effectiveFrom']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.effectiveFrom is required');
        }
        return value;
      })(),
      effectiveTo: json['effectiveTo']?.toString(),
      endpointCode: json['endpointCode']?.toString(),
      formula: (() {
        final map = _sdkworkAsMap(json['formula']);
        return map == null ? null : OfficialPricingFormula.fromJson(map);
      })(),
      groupCodes: (() {
        final list = _sdkworkAsList(json['groupCodes']);
        if (list == null) {
          throw FormatException('OfficialPricingRate.groupCodes is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      inputModalities: (() {
        final list = _sdkworkAsList(json['inputModalities']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      maxInputTokens: json['maxInputTokens']?.toString(),
      maxOutputTokens: json['maxOutputTokens']?.toString(),
      meterCode: (() {
        final value = json['meterCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.meterCode is required');
        }
        return value;
      })(),
      meterDisplayName: (() {
        final value = json['meterDisplayName']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.meterDisplayName is required');
        }
        return value;
      })(),
      minimumQuantity: (() {
        final value = json['minimumQuantity']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.minimumQuantity is required');
        }
        return value;
      })(),
      operationCode: (() {
        final value = json['operationCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.operationCode is required');
        }
        return value;
      })(),
      operationDisplayName: (() {
        final value = json['operationDisplayName']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.operationDisplayName is required');
        }
        return value;
      })(),
      operationKind: (() {
        final value = json['operationKind']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.operationKind is required');
        }
        return value;
      })(),
      outputModalities: (() {
        final list = _sdkworkAsList(json['outputModalities']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      priceBookCode: (() {
        final value = json['priceBookCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.priceBookCode is required');
        }
        return value;
      })(),
      priceBookVersion: (() {
        final value = json['priceBookVersion']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.priceBookVersion is required');
        }
        return value;
      })(),
      priority: json['priority'] is int ? json['priority'] : null,
      productCode: (() {
        final value = json['productCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.productCode is required');
        }
        return value;
      })(),
      productDisplayName: (() {
        final value = json['productDisplayName']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.productDisplayName is required');
        }
        return value;
      })(),
      productKind: (() {
        final value = json['productKind']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.productKind is required');
        }
        return value;
      })(),
      providerCode: (() {
        final value = json['providerCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.providerCode is required');
        }
        return value;
      })(),
      quantityAggregation: (() {
        final value = json['quantityAggregation']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.quantityAggregation is required');
        }
        return value;
      })(),
      quantityKind: (() {
        final value = json['quantityKind']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.quantityKind is required');
        }
        return value;
      })(),
      quantityStep: json['quantityStep']?.toString(),
      rateCode: (() {
        final value = json['rateCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.rateCode is required');
        }
        return value;
      })(),
      rateHash: (() {
        final value = json['rateHash']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.rateHash is required');
        }
        return value;
      })(),
      rateVariant: json['rateVariant']?.toString(),
      regionCode: (() {
        final value = json['regionCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.regionCode is required');
        }
        return value;
      })(),
      resourceCode: (() {
        final value = json['resourceCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.resourceCode is required');
        }
        return value;
      })(),
      resourceType: (() {
        final value = json['resourceType']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.resourceType is required');
        }
        return value;
      })(),
      schedule: _sdkworkAsMap(json['schedule']),
      sourceObservedAt: (() {
        final value = json['sourceObservedAt']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.sourceObservedAt is required');
        }
        return value;
      })(),
      sourceUrl: (() {
        final value = json['sourceUrl']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.sourceUrl is required');
        }
        return value;
      })(),
      supportsJsonSchema: json['supportsJsonSchema'] is bool ? json['supportsJsonSchema'] : null,
      supportsStreaming: json['supportsStreaming'] is bool ? json['supportsStreaming'] : null,
      supportsTools: json['supportsTools'] is bool ? json['supportsTools'] : null,
      tiers: (() {
        final list = _sdkworkAsList(json['tiers']);
        if (list == null) {
          throw FormatException('OfficialPricingRate.tiers is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : OfficialPricingRateTier.fromJson(map);
      })())
            .whereType<OfficialPricingRateTier>()
            .toList();
      })(),
      unitCode: (() {
        final value = json['unitCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.unitCode is required');
        }
        return value;
      })(),
      unitPrice: (() {
        final value = json['unitPrice']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.unitPrice is required');
        }
        return value;
      })(),
      unitSize: (() {
        final value = json['unitSize']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.unitSize is required');
        }
        return value;
      })(),
      usageScopes: (() {
        final list = _sdkworkAsList(json['usageScopes']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      vendorCode: (() {
        final value = json['vendorCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRate.vendorCode is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'apiFormat': apiFormat,
      'billability': billability,
      'calculationMode': calculationMode,
      'capabilities': capabilities?.map((item) => item).toList(),
      'catalogKey': catalogKey,
      'chargeTiming': chargeTiming,
      'conditions': conditions.map((item) => item.toJson()).toList(),
      'contextTokens': contextTokens,
      'currencyCode': currencyCode,
      'effectiveFrom': effectiveFrom,
      'effectiveTo': effectiveTo,
      'endpointCode': endpointCode,
      'formula': formula?.toJson(),
      'groupCodes': groupCodes.map((item) => item).toList(),
      'inputModalities': inputModalities?.map((item) => item).toList(),
      'maxInputTokens': maxInputTokens,
      'maxOutputTokens': maxOutputTokens,
      'meterCode': meterCode,
      'meterDisplayName': meterDisplayName,
      'minimumQuantity': minimumQuantity,
      'operationCode': operationCode,
      'operationDisplayName': operationDisplayName,
      'operationKind': operationKind,
      'outputModalities': outputModalities?.map((item) => item).toList(),
      'priceBookCode': priceBookCode,
      'priceBookVersion': priceBookVersion,
      'priority': priority,
      'productCode': productCode,
      'productDisplayName': productDisplayName,
      'productKind': productKind,
      'providerCode': providerCode,
      'quantityAggregation': quantityAggregation,
      'quantityKind': quantityKind,
      'quantityStep': quantityStep,
      'rateCode': rateCode,
      'rateHash': rateHash,
      'rateVariant': rateVariant,
      'regionCode': regionCode,
      'resourceCode': resourceCode,
      'resourceType': resourceType,
      'schedule': schedule,
      'sourceObservedAt': sourceObservedAt,
      'sourceUrl': sourceUrl,
      'supportsJsonSchema': supportsJsonSchema,
      'supportsStreaming': supportsStreaming,
      'supportsTools': supportsTools,
      'tiers': tiers.map((item) => item.toJson()).toList(),
      'unitCode': unitCode,
      'unitPrice': unitPrice,
      'unitSize': unitSize,
      'usageScopes': usageScopes?.map((item) => item).toList(),
      'vendorCode': vendorCode,
    };
  }
}

class OfficialPricingRateCondition {
  final String dimensionCode;
  final String operatorCode;
  final dynamic value;

  OfficialPricingRateCondition({
    required this.dimensionCode,
    required this.operatorCode,
    required this.value
  });

  factory OfficialPricingRateCondition.fromJson(Map<String, dynamic> json) {
    return OfficialPricingRateCondition(
      dimensionCode: (() {
        final value = json['dimensionCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRateCondition.dimensionCode is required');
        }
        return value;
      })(),
      operatorCode: (() {
        final value = json['operatorCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRateCondition.operatorCode is required');
        }
        return value;
      })(),
      value: (() {
        final value = json['value']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRateCondition.value is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'dimensionCode': dimensionCode,
      'operatorCode': operatorCode,
      'value': value,
    };
  }
}

class OfficialPricingRateTier {
  final String currencyCode;
  final String flatAmount;
  final String lowerBound;
  final String tierCode;
  final String unitPrice;
  final String unitSize;
  final String? upperBound;

  OfficialPricingRateTier({
    required this.currencyCode,
    required this.flatAmount,
    required this.lowerBound,
    required this.tierCode,
    required this.unitPrice,
    required this.unitSize,
    this.upperBound
  });

  factory OfficialPricingRateTier.fromJson(Map<String, dynamic> json) {
    return OfficialPricingRateTier(
      currencyCode: (() {
        final value = json['currencyCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRateTier.currencyCode is required');
        }
        return value;
      })(),
      flatAmount: (() {
        final value = json['flatAmount']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRateTier.flatAmount is required');
        }
        return value;
      })(),
      lowerBound: (() {
        final value = json['lowerBound']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRateTier.lowerBound is required');
        }
        return value;
      })(),
      tierCode: (() {
        final value = json['tierCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRateTier.tierCode is required');
        }
        return value;
      })(),
      unitPrice: (() {
        final value = json['unitPrice']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRateTier.unitPrice is required');
        }
        return value;
      })(),
      unitSize: (() {
        final value = json['unitSize']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRateTier.unitSize is required');
        }
        return value;
      })(),
      upperBound: json['upperBound']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'currencyCode': currencyCode,
      'flatAmount': flatAmount,
      'lowerBound': lowerBound,
      'tierCode': tierCode,
      'unitPrice': unitPrice,
      'unitSize': unitSize,
      'upperBound': upperBound,
    };
  }
}

class OfficialPricingRefreshResponse {
  final String catalogVersion;
  final bool changed;
  final int deprecatedPriceSettingCount;
  final String mode;
  final int modelCount;
  final int priceBookCount;
  final int priceCount;
  final int rateCount;
  final int removedPriceSettingCount;
  final int restoredPriceSettingCount;
  final String snapshotId;
  final String source;
  final String syncRunId;
  final bool synced;
  final int vendorCount;

  OfficialPricingRefreshResponse({
    required this.catalogVersion,
    required this.changed,
    required this.deprecatedPriceSettingCount,
    required this.mode,
    required this.modelCount,
    required this.priceBookCount,
    required this.priceCount,
    required this.rateCount,
    required this.removedPriceSettingCount,
    required this.restoredPriceSettingCount,
    required this.snapshotId,
    required this.source,
    required this.syncRunId,
    required this.synced,
    required this.vendorCount
  });

  factory OfficialPricingRefreshResponse.fromJson(Map<String, dynamic> json) {
    return OfficialPricingRefreshResponse(
      catalogVersion: (() {
        final value = json['catalogVersion']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRefreshResponse.catalogVersion is required');
        }
        return value;
      })(),
      changed: (() {
        final value = json['changed'];
        if (value is! bool) {
          throw FormatException('OfficialPricingRefreshResponse.changed is required');
        }
        return value;
      })(),
      deprecatedPriceSettingCount: (() {
        final value = json['deprecatedPriceSettingCount'];
        if (value is! int) {
          throw FormatException('OfficialPricingRefreshResponse.deprecatedPriceSettingCount is required');
        }
        return value;
      })(),
      mode: (() {
        final value = json['mode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRefreshResponse.mode is required');
        }
        return value;
      })(),
      modelCount: (() {
        final value = json['modelCount'];
        if (value is! int) {
          throw FormatException('OfficialPricingRefreshResponse.modelCount is required');
        }
        return value;
      })(),
      priceBookCount: (() {
        final value = json['priceBookCount'];
        if (value is! int) {
          throw FormatException('OfficialPricingRefreshResponse.priceBookCount is required');
        }
        return value;
      })(),
      priceCount: (() {
        final value = json['priceCount'];
        if (value is! int) {
          throw FormatException('OfficialPricingRefreshResponse.priceCount is required');
        }
        return value;
      })(),
      rateCount: (() {
        final value = json['rateCount'];
        if (value is! int) {
          throw FormatException('OfficialPricingRefreshResponse.rateCount is required');
        }
        return value;
      })(),
      removedPriceSettingCount: (() {
        final value = json['removedPriceSettingCount'];
        if (value is! int) {
          throw FormatException('OfficialPricingRefreshResponse.removedPriceSettingCount is required');
        }
        return value;
      })(),
      restoredPriceSettingCount: (() {
        final value = json['restoredPriceSettingCount'];
        if (value is! int) {
          throw FormatException('OfficialPricingRefreshResponse.restoredPriceSettingCount is required');
        }
        return value;
      })(),
      snapshotId: (() {
        final value = json['snapshotId']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRefreshResponse.snapshotId is required');
        }
        return value;
      })(),
      source: (() {
        final value = json['source']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRefreshResponse.source is required');
        }
        return value;
      })(),
      syncRunId: (() {
        final value = json['syncRunId']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRefreshResponse.syncRunId is required');
        }
        return value;
      })(),
      synced: (() {
        final value = json['synced'];
        if (value is! bool) {
          throw FormatException('OfficialPricingRefreshResponse.synced is required');
        }
        return value;
      })(),
      vendorCount: (() {
        final value = json['vendorCount'];
        if (value is! int) {
          throw FormatException('OfficialPricingRefreshResponse.vendorCount is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'catalogVersion': catalogVersion,
      'changed': changed,
      'deprecatedPriceSettingCount': deprecatedPriceSettingCount,
      'mode': mode,
      'modelCount': modelCount,
      'priceBookCount': priceBookCount,
      'priceCount': priceCount,
      'rateCount': rateCount,
      'removedPriceSettingCount': removedPriceSettingCount,
      'restoredPriceSettingCount': restoredPriceSettingCount,
      'snapshotId': snapshotId,
      'source': source,
      'syncRunId': syncRunId,
      'synced': synced,
      'vendorCount': vendorCount,
    };
  }
}

class OfficialPricingRegionFacet {
  final String code;
  final String count;
  final String id;

  OfficialPricingRegionFacet({
    required this.code,
    required this.count,
    required this.id
  });

  factory OfficialPricingRegionFacet.fromJson(Map<String, dynamic> json) {
    return OfficialPricingRegionFacet(
      code: (() {
        final value = json['code']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRegionFacet.code is required');
        }
        return value;
      })(),
      count: (() {
        final value = json['count']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRegionFacet.count is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRegionFacet.id is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'count': count,
      'id': id,
    };
  }
}

class OfficialPricingRegionOption {
  final String currencyCode;
  final bool isGlobal;
  final int rateCount;
  final String regionCode;

  OfficialPricingRegionOption({
    required this.currencyCode,
    required this.isGlobal,
    required this.rateCount,
    required this.regionCode
  });

  factory OfficialPricingRegionOption.fromJson(Map<String, dynamic> json) {
    return OfficialPricingRegionOption(
      currencyCode: (() {
        final value = json['currencyCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRegionOption.currencyCode is required');
        }
        return value;
      })(),
      isGlobal: (() {
        final value = json['isGlobal'];
        if (value is! bool) {
          throw FormatException('OfficialPricingRegionOption.isGlobal is required');
        }
        return value;
      })(),
      rateCount: (() {
        final value = json['rateCount'];
        if (value is! int) {
          throw FormatException('OfficialPricingRegionOption.rateCount is required');
        }
        return value;
      })(),
      regionCode: (() {
        final value = json['regionCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingRegionOption.regionCode is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'currencyCode': currencyCode,
      'isGlobal': isGlobal,
      'rateCount': rateCount,
      'regionCode': regionCode,
    };
  }
}

class OfficialPricingValueFacet {
  final String code;
  final String count;
  final String id;

  OfficialPricingValueFacet({
    required this.code,
    required this.count,
    required this.id
  });

  factory OfficialPricingValueFacet.fromJson(Map<String, dynamic> json) {
    return OfficialPricingValueFacet(
      code: (() {
        final value = json['code']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingValueFacet.code is required');
        }
        return value;
      })(),
      count: (() {
        final value = json['count']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingValueFacet.count is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('OfficialPricingValueFacet.id is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'count': count,
      'id': id,
    };
  }
}

class OfficialProductsListResult {
  final int code;
  final dynamic data;
  final String traceId;

  OfficialProductsListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory OfficialProductsListResult.fromJson(Map<String, dynamic> json) {
    return OfficialProductsListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('OfficialProductsListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('OfficialProductsListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class OfficialRatesListResult {
  final int code;
  final dynamic data;
  final String traceId;

  OfficialRatesListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory OfficialRatesListResult.fromJson(Map<String, dynamic> json) {
    return OfficialRatesListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('OfficialRatesListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('OfficialRatesListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class OfficialRatesRefreshResult {
  final int code;
  final dynamic data;
  final String traceId;

  OfficialRatesRefreshResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory OfficialRatesRefreshResult.fromJson(Map<String, dynamic> json) {
    return OfficialRatesRefreshResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('OfficialRatesRefreshResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('OfficialRatesRefreshResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class OfficialUpstreamAccountGroupPlanItem {
  final String groupCode;
  final String groupName;
  final String groupType;
  final String vendorCode;
  final String vendorName;

  OfficialUpstreamAccountGroupPlanItem({
    required this.groupCode,
    required this.groupName,
    required this.groupType,
    required this.vendorCode,
    required this.vendorName
  });

  factory OfficialUpstreamAccountGroupPlanItem.fromJson(Map<String, dynamic> json) {
    return OfficialUpstreamAccountGroupPlanItem(
      groupCode: (() {
        final value = json['groupCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialUpstreamAccountGroupPlanItem.groupCode is required');
        }
        return value;
      })(),
      groupName: (() {
        final value = json['groupName']?.toString();
        if (value == null) {
          throw FormatException('OfficialUpstreamAccountGroupPlanItem.groupName is required');
        }
        return value;
      })(),
      groupType: (() {
        final value = json['groupType']?.toString();
        if (value == null) {
          throw FormatException('OfficialUpstreamAccountGroupPlanItem.groupType is required');
        }
        return value;
      })(),
      vendorCode: (() {
        final value = json['vendorCode']?.toString();
        if (value == null) {
          throw FormatException('OfficialUpstreamAccountGroupPlanItem.vendorCode is required');
        }
        return value;
      })(),
      vendorName: (() {
        final value = json['vendorName']?.toString();
        if (value == null) {
          throw FormatException('OfficialUpstreamAccountGroupPlanItem.vendorName is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'groupCode': groupCode,
      'groupName': groupName,
      'groupType': groupType,
      'vendorCode': vendorCode,
      'vendorName': vendorName,
    };
  }
}

class OfficialUpstreamAccountGroupsInitialization {
  final List<OfficialUpstreamAccountGroupPlanItem> created;
  final int createdCount;
  final bool dryRun;
  final String locale;
  final List<OfficialUpstreamAccountGroupPlanItem> planned;
  final List<OfficialUpstreamAccountGroupPlanItem> skipped;

  OfficialUpstreamAccountGroupsInitialization({
    required this.created,
    required this.createdCount,
    required this.dryRun,
    required this.locale,
    required this.planned,
    required this.skipped
  });

  factory OfficialUpstreamAccountGroupsInitialization.fromJson(Map<String, dynamic> json) {
    return OfficialUpstreamAccountGroupsInitialization(
      created: (() {
        final list = _sdkworkAsList(json['created']);
        if (list == null) {
          throw FormatException('OfficialUpstreamAccountGroupsInitialization.created is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : OfficialUpstreamAccountGroupPlanItem.fromJson(map);
      })())
            .whereType<OfficialUpstreamAccountGroupPlanItem>()
            .toList();
      })(),
      createdCount: (() {
        final value = json['createdCount'];
        if (value is! int) {
          throw FormatException('OfficialUpstreamAccountGroupsInitialization.createdCount is required');
        }
        return value;
      })(),
      dryRun: (() {
        final value = json['dryRun'];
        if (value is! bool) {
          throw FormatException('OfficialUpstreamAccountGroupsInitialization.dryRun is required');
        }
        return value;
      })(),
      locale: (() {
        final value = json['locale']?.toString();
        if (value == null) {
          throw FormatException('OfficialUpstreamAccountGroupsInitialization.locale is required');
        }
        return value;
      })(),
      planned: (() {
        final list = _sdkworkAsList(json['planned']);
        if (list == null) {
          throw FormatException('OfficialUpstreamAccountGroupsInitialization.planned is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : OfficialUpstreamAccountGroupPlanItem.fromJson(map);
      })())
            .whereType<OfficialUpstreamAccountGroupPlanItem>()
            .toList();
      })(),
      skipped: (() {
        final list = _sdkworkAsList(json['skipped']);
        if (list == null) {
          throw FormatException('OfficialUpstreamAccountGroupsInitialization.skipped is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : OfficialUpstreamAccountGroupPlanItem.fromJson(map);
      })())
            .whereType<OfficialUpstreamAccountGroupPlanItem>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'created': created.map((item) => item.toJson()).toList(),
      'createdCount': createdCount,
      'dryRun': dryRun,
      'locale': locale,
      'planned': planned.map((item) => item.toJson()).toList(),
      'skipped': skipped.map((item) => item.toJson()).toList(),
    };
  }
}

class OssQuotasCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  OssQuotasCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory OssQuotasCreateResult.fromJson(Map<String, dynamic> json) {
    return OssQuotasCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('OssQuotasCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('OssQuotasCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class OssQuotasListResult {
  final int code;
  final dynamic data;
  final String traceId;

  OssQuotasListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory OssQuotasListResult.fromJson(Map<String, dynamic> json) {
    return OssQuotasListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('OssQuotasListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('OssQuotasListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class OssStorageReconciliationRunsCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  OssStorageReconciliationRunsCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory OssStorageReconciliationRunsCreateResult.fromJson(Map<String, dynamic> json) {
    return OssStorageReconciliationRunsCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('OssStorageReconciliationRunsCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('OssStorageReconciliationRunsCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class OssStorageReconciliationRunsListResult {
  final int code;
  final dynamic data;
  final String traceId;

  OssStorageReconciliationRunsListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory OssStorageReconciliationRunsListResult.fromJson(Map<String, dynamic> json) {
    return OssStorageReconciliationRunsListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('OssStorageReconciliationRunsListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('OssStorageReconciliationRunsListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class OssUsageListResult {
  final int code;
  final dynamic data;
  final String traceId;

  OssUsageListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory OssUsageListResult.fromJson(Map<String, dynamic> json) {
    return OssUsageListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('OssUsageListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('OssUsageListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class OverviewRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  OverviewRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory OverviewRetrieveResult.fromJson(Map<String, dynamic> json) {
    return OverviewRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('OverviewRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('OverviewRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class PackagesCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  PackagesCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory PackagesCreateResult.fromJson(Map<String, dynamic> json) {
    return PackagesCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('PackagesCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('PackagesCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class PackagesListResult {
  final int code;
  final dynamic data;
  final String traceId;

  PackagesListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory PackagesListResult.fromJson(Map<String, dynamic> json) {
    return PackagesListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('PackagesListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('PackagesListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class PackagesUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  PackagesUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory PackagesUpdateResult.fromJson(Map<String, dynamic> json) {
    return PackagesUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('PackagesUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('PackagesUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class PageInfo {
  final bool? hasMore;
  final String mode;
  final String? nextCursor;
  final int? page;
  final int? pageSize;
  final String? totalItems;
  final int? totalPages;

  PageInfo({
    this.hasMore,
    required this.mode,
    this.nextCursor,
    this.page,
    this.pageSize,
    this.totalItems,
    this.totalPages
  });

  factory PageInfo.fromJson(Map<String, dynamic> json) {
    return PageInfo(
      hasMore: json['hasMore'] is bool ? json['hasMore'] : null,
      mode: (() {
        final value = json['mode']?.toString();
        if (value == null) {
          throw FormatException('PageInfo.mode is required');
        }
        return value;
      })(),
      nextCursor: json['nextCursor']?.toString(),
      page: json['page'] is int ? json['page'] : null,
      pageSize: json['pageSize'] is int ? json['pageSize'] : null,
      totalItems: json['totalItems']?.toString(),
      totalPages: json['totalPages'] is int ? json['totalPages'] : null
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'hasMore': hasMore,
      'mode': mode,
      'nextCursor': nextCursor,
      'page': page,
      'pageSize': pageSize,
      'totalItems': totalItems,
      'totalPages': totalPages,
    };
  }
}

class PaymentProviderInventoryItem {
  final List<String> capabilities;
  final String? createdAt;
  final String displayName;
  final String id;
  final String providerCode;
  final String providerType;
  final int sortOrder;
  final String status;
  final List<String> supportedCountries;
  final List<String> supportedCurrencies;
  final String? updatedAt;

  PaymentProviderInventoryItem({
    required this.capabilities,
    this.createdAt,
    required this.displayName,
    required this.id,
    required this.providerCode,
    required this.providerType,
    required this.sortOrder,
    required this.status,
    required this.supportedCountries,
    required this.supportedCurrencies,
    this.updatedAt
  });

  factory PaymentProviderInventoryItem.fromJson(Map<String, dynamic> json) {
    return PaymentProviderInventoryItem(
      capabilities: (() {
        final list = _sdkworkAsList(json['capabilities']);
        if (list == null) {
          throw FormatException('PaymentProviderInventoryItem.capabilities is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      createdAt: json['createdAt']?.toString(),
      displayName: (() {
        final value = json['displayName']?.toString();
        if (value == null) {
          throw FormatException('PaymentProviderInventoryItem.displayName is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('PaymentProviderInventoryItem.id is required');
        }
        return value;
      })(),
      providerCode: (() {
        final value = json['providerCode']?.toString();
        if (value == null) {
          throw FormatException('PaymentProviderInventoryItem.providerCode is required');
        }
        return value;
      })(),
      providerType: (() {
        final value = json['providerType']?.toString();
        if (value == null) {
          throw FormatException('PaymentProviderInventoryItem.providerType is required');
        }
        return value;
      })(),
      sortOrder: (() {
        final value = json['sortOrder'];
        if (value is! int) {
          throw FormatException('PaymentProviderInventoryItem.sortOrder is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('PaymentProviderInventoryItem.status is required');
        }
        return value;
      })(),
      supportedCountries: (() {
        final list = _sdkworkAsList(json['supportedCountries']);
        if (list == null) {
          throw FormatException('PaymentProviderInventoryItem.supportedCountries is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      supportedCurrencies: (() {
        final list = _sdkworkAsList(json['supportedCurrencies']);
        if (list == null) {
          throw FormatException('PaymentProviderInventoryItem.supportedCurrencies is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      updatedAt: json['updatedAt']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'capabilities': capabilities.map((item) => item).toList(),
      'createdAt': createdAt,
      'displayName': displayName,
      'id': id,
      'providerCode': providerCode,
      'providerType': providerType,
      'sortOrder': sortOrder,
      'status': status,
      'supportedCountries': supportedCountries.map((item) => item).toList(),
      'supportedCurrencies': supportedCurrencies.map((item) => item).toList(),
      'updatedAt': updatedAt,
    };
  }
}

class PaymentProviderInventoryListResponse {
  final List<PaymentProviderInventoryItem> items;
  final PageInfo pageInfo;

  PaymentProviderInventoryListResponse({
    required this.items,
    required this.pageInfo
  });

  factory PaymentProviderInventoryListResponse.fromJson(Map<String, dynamic> json) {
    return PaymentProviderInventoryListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('PaymentProviderInventoryListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : PaymentProviderInventoryItem.fromJson(map);
      })())
            .whereType<PaymentProviderInventoryItem>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('PaymentProviderInventoryListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class PaymentProviderMutationResponse {
  final Map<String, dynamic> provider;

  PaymentProviderMutationResponse({
    required this.provider
  });

  factory PaymentProviderMutationResponse.fromJson(Map<String, dynamic> json) {
    return PaymentProviderMutationResponse(
      provider: (() {
        final map = _sdkworkAsMap(json['provider']);
        if (map == null) {
          throw FormatException('PaymentProviderMutationResponse.provider is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'provider': provider.map((key, item) => MapEntry(key, item)),
    };
  }
}

class PlansCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  PlansCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory PlansCreateResult.fromJson(Map<String, dynamic> json) {
    return PlansCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('PlansCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('PlansCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class PlansListResult {
  final int code;
  final dynamic data;
  final String traceId;

  PlansListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory PlansListResult.fromJson(Map<String, dynamic> json) {
    return PlansListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('PlansListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('PlansListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class PlansRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  PlansRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory PlansRetrieveResult.fromJson(Map<String, dynamic> json) {
    return PlansRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('PlansRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('PlansRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class PlansUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  PlansUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory PlansUpdateResult.fromJson(Map<String, dynamic> json) {
    return PlansUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('PlansUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('PlansUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class PriceSettingUpsertRequest {
  final String? effectiveFrom;
  final String? effectiveTo;
  final String formulaMode;
  final String? markupAmount;
  final String? multiplier;
  final String officialRateCode;
  final String pricingPlanId;
  final String? priority;
  final String? ruleId;
  final Map<String, dynamic>? schedule;
  final String? status;
  final String? unitPriceOverride;

  PriceSettingUpsertRequest({
    this.effectiveFrom,
    this.effectiveTo,
    required this.formulaMode,
    this.markupAmount,
    this.multiplier,
    required this.officialRateCode,
    required this.pricingPlanId,
    this.priority,
    this.ruleId,
    this.schedule,
    this.status,
    this.unitPriceOverride
  });

  factory PriceSettingUpsertRequest.fromJson(Map<String, dynamic> json) {
    return PriceSettingUpsertRequest(
      effectiveFrom: json['effectiveFrom']?.toString(),
      effectiveTo: json['effectiveTo']?.toString(),
      formulaMode: (() {
        final value = json['formulaMode']?.toString();
        if (value == null) {
          throw FormatException('PriceSettingUpsertRequest.formulaMode is required');
        }
        return value;
      })(),
      markupAmount: json['markupAmount']?.toString(),
      multiplier: json['multiplier']?.toString(),
      officialRateCode: (() {
        final value = json['officialRateCode']?.toString();
        if (value == null) {
          throw FormatException('PriceSettingUpsertRequest.officialRateCode is required');
        }
        return value;
      })(),
      pricingPlanId: (() {
        final value = json['pricingPlanId']?.toString();
        if (value == null) {
          throw FormatException('PriceSettingUpsertRequest.pricingPlanId is required');
        }
        return value;
      })(),
      priority: json['priority']?.toString(),
      ruleId: json['ruleId']?.toString(),
      schedule: _sdkworkAsMap(json['schedule']),
      status: json['status']?.toString(),
      unitPriceOverride: json['unitPriceOverride']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'effectiveFrom': effectiveFrom,
      'effectiveTo': effectiveTo,
      'formulaMode': formulaMode,
      'markupAmount': markupAmount,
      'multiplier': multiplier,
      'officialRateCode': officialRateCode,
      'pricingPlanId': pricingPlanId,
      'priority': priority,
      'ruleId': ruleId,
      'schedule': schedule,
      'status': status,
      'unitPriceOverride': unitPriceOverride,
    };
  }
}

class PriceSettingsRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  PriceSettingsRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory PriceSettingsRetrieveResult.fromJson(Map<String, dynamic> json) {
    return PriceSettingsRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('PriceSettingsRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('PriceSettingsRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class PriceSettingsUpsertResult {
  final int code;
  final dynamic data;
  final String traceId;

  PriceSettingsUpsertResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory PriceSettingsUpsertResult.fromJson(Map<String, dynamic> json) {
    return PriceSettingsUpsertResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('PriceSettingsUpsertResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('PriceSettingsUpsertResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class PricingDefaultRegionCreateRequest {
  final String catalogKey;
  final String currencyCode;
  final String defaultRegionCode;
  final String? description;
  final String? effectiveFrom;
  final String? effectiveTo;
  final String productCode;
  final String? providerCode;
  final String? resourceCode;
  final String vendorCode;

  PricingDefaultRegionCreateRequest({
    required this.catalogKey,
    required this.currencyCode,
    required this.defaultRegionCode,
    this.description,
    this.effectiveFrom,
    this.effectiveTo,
    required this.productCode,
    this.providerCode,
    this.resourceCode,
    required this.vendorCode
  });

  factory PricingDefaultRegionCreateRequest.fromJson(Map<String, dynamic> json) {
    return PricingDefaultRegionCreateRequest(
      catalogKey: (() {
        final value = json['catalogKey']?.toString();
        if (value == null) {
          throw FormatException('PricingDefaultRegionCreateRequest.catalogKey is required');
        }
        return value;
      })(),
      currencyCode: (() {
        final value = json['currencyCode']?.toString();
        if (value == null) {
          throw FormatException('PricingDefaultRegionCreateRequest.currencyCode is required');
        }
        return value;
      })(),
      defaultRegionCode: (() {
        final value = json['defaultRegionCode']?.toString();
        if (value == null) {
          throw FormatException('PricingDefaultRegionCreateRequest.defaultRegionCode is required');
        }
        return value;
      })(),
      description: json['description']?.toString(),
      effectiveFrom: json['effectiveFrom']?.toString(),
      effectiveTo: json['effectiveTo']?.toString(),
      productCode: (() {
        final value = json['productCode']?.toString();
        if (value == null) {
          throw FormatException('PricingDefaultRegionCreateRequest.productCode is required');
        }
        return value;
      })(),
      providerCode: json['providerCode']?.toString(),
      resourceCode: json['resourceCode']?.toString(),
      vendorCode: (() {
        final value = json['vendorCode']?.toString();
        if (value == null) {
          throw FormatException('PricingDefaultRegionCreateRequest.vendorCode is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'catalogKey': catalogKey,
      'currencyCode': currencyCode,
      'defaultRegionCode': defaultRegionCode,
      'description': description,
      'effectiveFrom': effectiveFrom,
      'effectiveTo': effectiveTo,
      'productCode': productCode,
      'providerCode': providerCode,
      'resourceCode': resourceCode,
      'vendorCode': vendorCode,
    };
  }
}

class PricingPlanCreateRequest {
  final String basePriceSide;
  final String? chargeMode;
  final String currencyCode;
  final String? effectiveFrom;
  final String? effectiveTo;
  final String minimumChargeAmount;
  final String planCode;
  final String planName;
  final String roundingMode;
  final String? settlementMode;
  final String status;

  PricingPlanCreateRequest({
    required this.basePriceSide,
    this.chargeMode,
    required this.currencyCode,
    this.effectiveFrom,
    this.effectiveTo,
    required this.minimumChargeAmount,
    required this.planCode,
    required this.planName,
    required this.roundingMode,
    this.settlementMode,
    required this.status
  });

  factory PricingPlanCreateRequest.fromJson(Map<String, dynamic> json) {
    return PricingPlanCreateRequest(
      basePriceSide: (() {
        final value = json['basePriceSide']?.toString();
        if (value == null) {
          throw FormatException('PricingPlanCreateRequest.basePriceSide is required');
        }
        return value;
      })(),
      chargeMode: json['chargeMode']?.toString(),
      currencyCode: (() {
        final value = json['currencyCode']?.toString();
        if (value == null) {
          throw FormatException('PricingPlanCreateRequest.currencyCode is required');
        }
        return value;
      })(),
      effectiveFrom: json['effectiveFrom']?.toString(),
      effectiveTo: json['effectiveTo']?.toString(),
      minimumChargeAmount: (() {
        final value = json['minimumChargeAmount']?.toString();
        if (value == null) {
          throw FormatException('PricingPlanCreateRequest.minimumChargeAmount is required');
        }
        return value;
      })(),
      planCode: (() {
        final value = json['planCode']?.toString();
        if (value == null) {
          throw FormatException('PricingPlanCreateRequest.planCode is required');
        }
        return value;
      })(),
      planName: (() {
        final value = json['planName']?.toString();
        if (value == null) {
          throw FormatException('PricingPlanCreateRequest.planName is required');
        }
        return value;
      })(),
      roundingMode: (() {
        final value = json['roundingMode']?.toString();
        if (value == null) {
          throw FormatException('PricingPlanCreateRequest.roundingMode is required');
        }
        return value;
      })(),
      settlementMode: json['settlementMode']?.toString(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('PricingPlanCreateRequest.status is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'basePriceSide': basePriceSide,
      'chargeMode': chargeMode,
      'currencyCode': currencyCode,
      'effectiveFrom': effectiveFrom,
      'effectiveTo': effectiveTo,
      'minimumChargeAmount': minimumChargeAmount,
      'planCode': planCode,
      'planName': planName,
      'roundingMode': roundingMode,
      'settlementMode': settlementMode,
      'status': status,
    };
  }
}

class PricingPlanUpdateRequest {
  final String basePriceSide;
  final String? chargeMode;
  final String currencyCode;
  final String? effectiveFrom;
  final String? effectiveTo;
  final String minimumChargeAmount;
  final String? planCode;
  final String planName;
  final String roundingMode;
  final String? settlementMode;
  final String status;

  PricingPlanUpdateRequest({
    required this.basePriceSide,
    this.chargeMode,
    required this.currencyCode,
    this.effectiveFrom,
    this.effectiveTo,
    required this.minimumChargeAmount,
    this.planCode,
    required this.planName,
    required this.roundingMode,
    this.settlementMode,
    required this.status
  });

  factory PricingPlanUpdateRequest.fromJson(Map<String, dynamic> json) {
    return PricingPlanUpdateRequest(
      basePriceSide: (() {
        final value = json['basePriceSide']?.toString();
        if (value == null) {
          throw FormatException('PricingPlanUpdateRequest.basePriceSide is required');
        }
        return value;
      })(),
      chargeMode: json['chargeMode']?.toString(),
      currencyCode: (() {
        final value = json['currencyCode']?.toString();
        if (value == null) {
          throw FormatException('PricingPlanUpdateRequest.currencyCode is required');
        }
        return value;
      })(),
      effectiveFrom: json['effectiveFrom']?.toString(),
      effectiveTo: json['effectiveTo']?.toString(),
      minimumChargeAmount: (() {
        final value = json['minimumChargeAmount']?.toString();
        if (value == null) {
          throw FormatException('PricingPlanUpdateRequest.minimumChargeAmount is required');
        }
        return value;
      })(),
      planCode: json['planCode']?.toString(),
      planName: (() {
        final value = json['planName']?.toString();
        if (value == null) {
          throw FormatException('PricingPlanUpdateRequest.planName is required');
        }
        return value;
      })(),
      roundingMode: (() {
        final value = json['roundingMode']?.toString();
        if (value == null) {
          throw FormatException('PricingPlanUpdateRequest.roundingMode is required');
        }
        return value;
      })(),
      settlementMode: json['settlementMode']?.toString(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('PricingPlanUpdateRequest.status is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'basePriceSide': basePriceSide,
      'chargeMode': chargeMode,
      'currencyCode': currencyCode,
      'effectiveFrom': effectiveFrom,
      'effectiveTo': effectiveTo,
      'minimumChargeAmount': minimumChargeAmount,
      'planCode': planCode,
      'planName': planName,
      'roundingMode': roundingMode,
      'settlementMode': settlementMode,
      'status': status,
    };
  }
}

class PricingRuleCreateRequest {
  final String? catalogKey;
  final List<Map<String, dynamic>>? conditions;
  final String? effectiveFrom;
  final String? effectiveTo;
  final String formulaMode;
  final String? markupAmount;
  final String? meterCode;
  final String? multiplier;
  final String? operationCode;
  final String pricingPlanId;
  final int? priority;
  final String? productCode;
  final String? providerCode;
  final String? regionCode;
  final String ruleCode;
  final Map<String, dynamic>? schedule;
  final String status;
  final String? unitPriceOverride;

  PricingRuleCreateRequest({
    this.catalogKey,
    this.conditions,
    this.effectiveFrom,
    this.effectiveTo,
    required this.formulaMode,
    this.markupAmount,
    this.meterCode,
    this.multiplier,
    this.operationCode,
    required this.pricingPlanId,
    this.priority,
    this.productCode,
    this.providerCode,
    this.regionCode,
    required this.ruleCode,
    this.schedule,
    required this.status,
    this.unitPriceOverride
  });

  factory PricingRuleCreateRequest.fromJson(Map<String, dynamic> json) {
    return PricingRuleCreateRequest(
      catalogKey: json['catalogKey']?.toString(),
      conditions: (() {
        final list = _sdkworkAsList(json['conditions']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => _sdkworkAsMap(item))
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      effectiveFrom: json['effectiveFrom']?.toString(),
      effectiveTo: json['effectiveTo']?.toString(),
      formulaMode: (() {
        final value = json['formulaMode']?.toString();
        if (value == null) {
          throw FormatException('PricingRuleCreateRequest.formulaMode is required');
        }
        return value;
      })(),
      markupAmount: json['markupAmount']?.toString(),
      meterCode: json['meterCode']?.toString(),
      multiplier: json['multiplier']?.toString(),
      operationCode: json['operationCode']?.toString(),
      pricingPlanId: (() {
        final value = json['pricingPlanId']?.toString();
        if (value == null) {
          throw FormatException('PricingRuleCreateRequest.pricingPlanId is required');
        }
        return value;
      })(),
      priority: json['priority'] is int ? json['priority'] : null,
      productCode: json['productCode']?.toString(),
      providerCode: json['providerCode']?.toString(),
      regionCode: json['regionCode']?.toString(),
      ruleCode: (() {
        final value = json['ruleCode']?.toString();
        if (value == null) {
          throw FormatException('PricingRuleCreateRequest.ruleCode is required');
        }
        return value;
      })(),
      schedule: _sdkworkAsMap(json['schedule']),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('PricingRuleCreateRequest.status is required');
        }
        return value;
      })(),
      unitPriceOverride: json['unitPriceOverride']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'catalogKey': catalogKey,
      'conditions': conditions?.map((item) => item).toList(),
      'effectiveFrom': effectiveFrom,
      'effectiveTo': effectiveTo,
      'formulaMode': formulaMode,
      'markupAmount': markupAmount,
      'meterCode': meterCode,
      'multiplier': multiplier,
      'operationCode': operationCode,
      'pricingPlanId': pricingPlanId,
      'priority': priority,
      'productCode': productCode,
      'providerCode': providerCode,
      'regionCode': regionCode,
      'ruleCode': ruleCode,
      'schedule': schedule,
      'status': status,
      'unitPriceOverride': unitPriceOverride,
    };
  }
}

class PricingRuleUpdateRequest {
  final String? catalogKey;
  final List<Map<String, dynamic>>? conditions;
  final String? effectiveFrom;
  final String? effectiveTo;
  final String formulaMode;
  final String? markupAmount;
  final String? meterCode;
  final String? multiplier;
  final String? operationCode;
  final String pricingPlanId;
  final int? priority;
  final String? productCode;
  final String? providerCode;
  final String? regionCode;
  final String? ruleCode;
  final Map<String, dynamic>? schedule;
  final String status;
  final String? unitPriceOverride;

  PricingRuleUpdateRequest({
    this.catalogKey,
    this.conditions,
    this.effectiveFrom,
    this.effectiveTo,
    required this.formulaMode,
    this.markupAmount,
    this.meterCode,
    this.multiplier,
    this.operationCode,
    required this.pricingPlanId,
    this.priority,
    this.productCode,
    this.providerCode,
    this.regionCode,
    this.ruleCode,
    this.schedule,
    required this.status,
    this.unitPriceOverride
  });

  factory PricingRuleUpdateRequest.fromJson(Map<String, dynamic> json) {
    return PricingRuleUpdateRequest(
      catalogKey: json['catalogKey']?.toString(),
      conditions: (() {
        final list = _sdkworkAsList(json['conditions']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => _sdkworkAsMap(item))
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      effectiveFrom: json['effectiveFrom']?.toString(),
      effectiveTo: json['effectiveTo']?.toString(),
      formulaMode: (() {
        final value = json['formulaMode']?.toString();
        if (value == null) {
          throw FormatException('PricingRuleUpdateRequest.formulaMode is required');
        }
        return value;
      })(),
      markupAmount: json['markupAmount']?.toString(),
      meterCode: json['meterCode']?.toString(),
      multiplier: json['multiplier']?.toString(),
      operationCode: json['operationCode']?.toString(),
      pricingPlanId: (() {
        final value = json['pricingPlanId']?.toString();
        if (value == null) {
          throw FormatException('PricingRuleUpdateRequest.pricingPlanId is required');
        }
        return value;
      })(),
      priority: json['priority'] is int ? json['priority'] : null,
      productCode: json['productCode']?.toString(),
      providerCode: json['providerCode']?.toString(),
      regionCode: json['regionCode']?.toString(),
      ruleCode: json['ruleCode']?.toString(),
      schedule: _sdkworkAsMap(json['schedule']),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('PricingRuleUpdateRequest.status is required');
        }
        return value;
      })(),
      unitPriceOverride: json['unitPriceOverride']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'catalogKey': catalogKey,
      'conditions': conditions?.map((item) => item).toList(),
      'effectiveFrom': effectiveFrom,
      'effectiveTo': effectiveTo,
      'formulaMode': formulaMode,
      'markupAmount': markupAmount,
      'meterCode': meterCode,
      'multiplier': multiplier,
      'operationCode': operationCode,
      'pricingPlanId': pricingPlanId,
      'priority': priority,
      'productCode': productCode,
      'providerCode': providerCode,
      'regionCode': regionCode,
      'ruleCode': ruleCode,
      'schedule': schedule,
      'status': status,
      'unitPriceOverride': unitPriceOverride,
    };
  }
}

class ProblemDetail {
  final int code;
  final String? detail;
  final List<FieldError>? errors;
  final String? i18nKey;
  final String? instance;
  final String? locale;
  final int status;
  final String title;
  final String traceId;
  final String type;

  ProblemDetail({
    required this.code,
    this.detail,
    this.errors,
    this.i18nKey,
    this.instance,
    this.locale,
    required this.status,
    required this.title,
    required this.traceId,
    required this.type
  });

  factory ProblemDetail.fromJson(Map<String, dynamic> json) {
    return ProblemDetail(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ProblemDetail.code is required');
        }
        return value;
      })(),
      detail: json['detail']?.toString(),
      errors: (() {
        final list = _sdkworkAsList(json['errors']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : FieldError.fromJson(map);
      })())
            .whereType<FieldError>()
            .toList();
      })(),
      i18nKey: json['i18nKey']?.toString(),
      instance: json['instance']?.toString(),
      locale: json['locale']?.toString(),
      status: (() {
        final value = json['status'];
        if (value is! int) {
          throw FormatException('ProblemDetail.status is required');
        }
        return value;
      })(),
      title: (() {
        final value = json['title']?.toString();
        if (value == null) {
          throw FormatException('ProblemDetail.title is required');
        }
        return value;
      })(),
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ProblemDetail.traceId is required');
        }
        return value;
      })(),
      type: (() {
        final value = json['type']?.toString();
        if (value == null) {
          throw FormatException('ProblemDetail.type is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'detail': detail,
      'errors': errors?.map((item) => item.toJson()).toList(),
      'i18nKey': i18nKey,
      'instance': instance,
      'locale': locale,
      'status': status,
      'title': title,
      'traceId': traceId,
      'type': type,
    };
  }
}

class ProvidersListResult {
  final int code;
  final dynamic data;
  final String traceId;

  ProvidersListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ProvidersListResult.fromJson(Map<String, dynamic> json) {
    return ProvidersListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ProvidersListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ProvidersListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ProvidersUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  ProvidersUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ProvidersUpdateResult.fromJson(Map<String, dynamic> json) {
    return ProvidersUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ProvidersUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ProvidersUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class RateCardCreateRequest {
  final String? effectiveFrom;
  final String? effectiveTo;
  final String pricingPlanId;
  final int? priority;
  final String status;
  final String? subjectCode;
  final String? subjectId;
  final String subjectType;

  RateCardCreateRequest({
    this.effectiveFrom,
    this.effectiveTo,
    required this.pricingPlanId,
    this.priority,
    required this.status,
    this.subjectCode,
    this.subjectId,
    required this.subjectType
  });

  factory RateCardCreateRequest.fromJson(Map<String, dynamic> json) {
    return RateCardCreateRequest(
      effectiveFrom: json['effectiveFrom']?.toString(),
      effectiveTo: json['effectiveTo']?.toString(),
      pricingPlanId: (() {
        final value = json['pricingPlanId']?.toString();
        if (value == null) {
          throw FormatException('RateCardCreateRequest.pricingPlanId is required');
        }
        return value;
      })(),
      priority: json['priority'] is int ? json['priority'] : null,
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('RateCardCreateRequest.status is required');
        }
        return value;
      })(),
      subjectCode: json['subjectCode']?.toString(),
      subjectId: json['subjectId']?.toString(),
      subjectType: (() {
        final value = json['subjectType']?.toString();
        if (value == null) {
          throw FormatException('RateCardCreateRequest.subjectType is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'effectiveFrom': effectiveFrom,
      'effectiveTo': effectiveTo,
      'pricingPlanId': pricingPlanId,
      'priority': priority,
      'status': status,
      'subjectCode': subjectCode,
      'subjectId': subjectId,
      'subjectType': subjectType,
    };
  }
}

class RateCardUpdateRequest {
  final String? effectiveFrom;
  final String? effectiveTo;
  final String pricingPlanId;
  final int? priority;
  final String status;
  final String? subjectCode;
  final String? subjectId;
  final String subjectType;

  RateCardUpdateRequest({
    this.effectiveFrom,
    this.effectiveTo,
    required this.pricingPlanId,
    this.priority,
    required this.status,
    this.subjectCode,
    this.subjectId,
    required this.subjectType
  });

  factory RateCardUpdateRequest.fromJson(Map<String, dynamic> json) {
    return RateCardUpdateRequest(
      effectiveFrom: json['effectiveFrom']?.toString(),
      effectiveTo: json['effectiveTo']?.toString(),
      pricingPlanId: (() {
        final value = json['pricingPlanId']?.toString();
        if (value == null) {
          throw FormatException('RateCardUpdateRequest.pricingPlanId is required');
        }
        return value;
      })(),
      priority: json['priority'] is int ? json['priority'] : null,
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('RateCardUpdateRequest.status is required');
        }
        return value;
      })(),
      subjectCode: json['subjectCode']?.toString(),
      subjectId: json['subjectId']?.toString(),
      subjectType: (() {
        final value = json['subjectType']?.toString();
        if (value == null) {
          throw FormatException('RateCardUpdateRequest.subjectType is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'effectiveFrom': effectiveFrom,
      'effectiveTo': effectiveTo,
      'pricingPlanId': pricingPlanId,
      'priority': priority,
      'status': status,
      'subjectCode': subjectCode,
      'subjectId': subjectId,
      'subjectType': subjectType,
    };
  }
}

class RateCardsCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  RateCardsCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory RateCardsCreateResult.fromJson(Map<String, dynamic> json) {
    return RateCardsCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('RateCardsCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('RateCardsCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class RateCardsListResult {
  final int code;
  final dynamic data;
  final String traceId;

  RateCardsListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory RateCardsListResult.fromJson(Map<String, dynamic> json) {
    return RateCardsListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('RateCardsListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('RateCardsListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class RateCardsUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  RateCardsUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory RateCardsUpdateResult.fromJson(Map<String, dynamic> json) {
    return RateCardsUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('RateCardsUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('RateCardsUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class RateLimitsApiKeysCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  RateLimitsApiKeysCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory RateLimitsApiKeysCreateResult.fromJson(Map<String, dynamic> json) {
    return RateLimitsApiKeysCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('RateLimitsApiKeysCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('RateLimitsApiKeysCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class RateLimitsApiKeysListResult {
  final int code;
  final dynamic data;
  final String traceId;

  RateLimitsApiKeysListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory RateLimitsApiKeysListResult.fromJson(Map<String, dynamic> json) {
    return RateLimitsApiKeysListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('RateLimitsApiKeysListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('RateLimitsApiKeysListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class RateLimitsIpCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  RateLimitsIpCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory RateLimitsIpCreateResult.fromJson(Map<String, dynamic> json) {
    return RateLimitsIpCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('RateLimitsIpCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('RateLimitsIpCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class RateLimitsIpListResult {
  final int code;
  final dynamic data;
  final String traceId;

  RateLimitsIpListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory RateLimitsIpListResult.fromJson(Map<String, dynamic> json) {
    return RateLimitsIpListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('RateLimitsIpListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('RateLimitsIpListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class RateLimitsModelsCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  RateLimitsModelsCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory RateLimitsModelsCreateResult.fromJson(Map<String, dynamic> json) {
    return RateLimitsModelsCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('RateLimitsModelsCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('RateLimitsModelsCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class RateLimitsModelsListResult {
  final int code;
  final dynamic data;
  final String traceId;

  RateLimitsModelsListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory RateLimitsModelsListResult.fromJson(Map<String, dynamic> json) {
    return RateLimitsModelsListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('RateLimitsModelsListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('RateLimitsModelsListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ReactivateUpstreamAccountCredentialRequest {
  final String credentialName;
  final int? priority;

  ReactivateUpstreamAccountCredentialRequest({
    required this.credentialName,
    this.priority
  });

  factory ReactivateUpstreamAccountCredentialRequest.fromJson(Map<String, dynamic> json) {
    return ReactivateUpstreamAccountCredentialRequest(
      credentialName: (() {
        final value = json['credentialName']?.toString();
        if (value == null) {
          throw FormatException('ReactivateUpstreamAccountCredentialRequest.credentialName is required');
        }
        return value;
      })(),
      priority: json['priority'] is int ? json['priority'] : null
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'credentialName': credentialName,
      'priority': priority,
    };
  }
}

class RechargePackageMutationRequest {
  final String bonusPoints;
  final String currencyCode;
  final int discount;
  final String priceAmount;
  final String status;

  RechargePackageMutationRequest({
    required this.bonusPoints,
    required this.currencyCode,
    required this.discount,
    required this.priceAmount,
    required this.status
  });

  factory RechargePackageMutationRequest.fromJson(Map<String, dynamic> json) {
    return RechargePackageMutationRequest(
      bonusPoints: (() {
        final value = json['bonusPoints']?.toString();
        if (value == null) {
          throw FormatException('RechargePackageMutationRequest.bonusPoints is required');
        }
        return value;
      })(),
      currencyCode: (() {
        final value = json['currencyCode']?.toString();
        if (value == null) {
          throw FormatException('RechargePackageMutationRequest.currencyCode is required');
        }
        return value;
      })(),
      discount: (() {
        final value = json['discount'];
        if (value is! int) {
          throw FormatException('RechargePackageMutationRequest.discount is required');
        }
        return value;
      })(),
      priceAmount: (() {
        final value = json['priceAmount']?.toString();
        if (value == null) {
          throw FormatException('RechargePackageMutationRequest.priceAmount is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('RechargePackageMutationRequest.status is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'bonusPoints': bonusPoints,
      'currencyCode': currencyCode,
      'discount': discount,
      'priceAmount': priceAmount,
      'status': status,
    };
  }
}

class RechargePackagePage {
  final List<AdminRechargePackage> items;
  final PageInfo pageInfo;

  RechargePackagePage({
    required this.items,
    required this.pageInfo
  });

  factory RechargePackagePage.fromJson(Map<String, dynamic> json) {
    return RechargePackagePage(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('RechargePackagePage.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : AdminRechargePackage.fromJson(map);
      })())
            .whereType<AdminRechargePackage>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('RechargePackagePage.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class RechargeRecordsListResult {
  final int code;
  final dynamic data;
  final String traceId;

  RechargeRecordsListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory RechargeRecordsListResult.fromJson(Map<String, dynamic> json) {
    return RechargeRecordsListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('RechargeRecordsListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('RechargeRecordsListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class RechargeRecordsRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  RechargeRecordsRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory RechargeRecordsRetrieveResult.fromJson(Map<String, dynamic> json) {
    return RechargeRecordsRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('RechargeRecordsRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('RechargeRecordsRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class RechargeSettingsUpdateRequest {
  final String baseCurrencyCode;
  final String basePointsPerCny;
  final Map<String, String> currencyToCnyRates;

  RechargeSettingsUpdateRequest({
    required this.baseCurrencyCode,
    required this.basePointsPerCny,
    required this.currencyToCnyRates
  });

  factory RechargeSettingsUpdateRequest.fromJson(Map<String, dynamic> json) {
    return RechargeSettingsUpdateRequest(
      baseCurrencyCode: (() {
        final value = json['baseCurrencyCode']?.toString();
        if (value == null) {
          throw FormatException('RechargeSettingsUpdateRequest.baseCurrencyCode is required');
        }
        return value;
      })(),
      basePointsPerCny: (() {
        final value = json['basePointsPerCny']?.toString();
        if (value == null) {
          throw FormatException('RechargeSettingsUpdateRequest.basePointsPerCny is required');
        }
        return value;
      })(),
      currencyToCnyRates: (() {
        final map = _sdkworkAsMap(json['currencyToCnyRates']);
        if (map == null) {
          throw FormatException('RechargeSettingsUpdateRequest.currencyToCnyRates is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'baseCurrencyCode': baseCurrencyCode,
      'basePointsPerCny': basePointsPerCny,
      'currencyToCnyRates': currencyToCnyRates.map((key, item) => MapEntry(key, item)),
    };
  }
}

class RecordsListResult {
  final int code;
  final dynamic data;
  final String traceId;

  RecordsListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory RecordsListResult.fromJson(Map<String, dynamic> json) {
    return RecordsListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('RecordsListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('RecordsListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class RecordsSummaryRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  RecordsSummaryRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory RecordsSummaryRetrieveResult.fromJson(Map<String, dynamic> json) {
    return RecordsSummaryRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('RecordsSummaryRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('RecordsSummaryRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ReferralRelationsListResult {
  final int code;
  final dynamic data;
  final String traceId;

  ReferralRelationsListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ReferralRelationsListResult.fromJson(Map<String, dynamic> json) {
    return ReferralRelationsListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ReferralRelationsListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ReferralRelationsListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ReferralStatsListResult {
  final int code;
  final dynamic data;
  final String traceId;

  ReferralStatsListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ReferralStatsListResult.fromJson(Map<String, dynamic> json) {
    return ReferralStatsListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ReferralStatsListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ReferralStatsListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ReferralStrategiesCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  ReferralStrategiesCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ReferralStrategiesCreateResult.fromJson(Map<String, dynamic> json) {
    return ReferralStrategiesCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ReferralStrategiesCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ReferralStrategiesCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ReferralStrategiesListResult {
  final int code;
  final dynamic data;
  final String traceId;

  ReferralStrategiesListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ReferralStrategiesListResult.fromJson(Map<String, dynamic> json) {
    return ReferralStrategiesListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ReferralStrategiesListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ReferralStrategiesListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ReferralStrategiesRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  ReferralStrategiesRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ReferralStrategiesRetrieveResult.fromJson(Map<String, dynamic> json) {
    return ReferralStrategiesRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ReferralStrategiesRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ReferralStrategiesRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ReferralStrategiesUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  ReferralStrategiesUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ReferralStrategiesUpdateResult.fromJson(Map<String, dynamic> json) {
    return ReferralStrategiesUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ReferralStrategiesUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ReferralStrategiesUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ReplaceUpstreamAccountGroupMembersRequest {
  final List<UpstreamAccountGroupMemberInput> items;

  ReplaceUpstreamAccountGroupMembersRequest({
    required this.items
  });

  factory ReplaceUpstreamAccountGroupMembersRequest.fromJson(Map<String, dynamic> json) {
    return ReplaceUpstreamAccountGroupMembersRequest(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('ReplaceUpstreamAccountGroupMembersRequest.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamAccountGroupMemberInput.fromJson(map);
      })())
            .whereType<UpstreamAccountGroupMemberInput>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
    };
  }
}

class ReplaceUpstreamAccountGroupResourcePricesRequest {
  final List<UpstreamAccountGroupResourcePriceInput> items;

  ReplaceUpstreamAccountGroupResourcePricesRequest({
    required this.items
  });

  factory ReplaceUpstreamAccountGroupResourcePricesRequest.fromJson(Map<String, dynamic> json) {
    return ReplaceUpstreamAccountGroupResourcePricesRequest(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('ReplaceUpstreamAccountGroupResourcePricesRequest.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamAccountGroupResourcePriceInput.fromJson(map);
      })())
            .whereType<UpstreamAccountGroupResourcePriceInput>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
    };
  }
}

class ReplaceUpstreamAccountGroupResourcesRequest {
  final List<UpstreamResourceEntitlementInput> items;

  ReplaceUpstreamAccountGroupResourcesRequest({
    required this.items
  });

  factory ReplaceUpstreamAccountGroupResourcesRequest.fromJson(Map<String, dynamic> json) {
    return ReplaceUpstreamAccountGroupResourcesRequest(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('ReplaceUpstreamAccountGroupResourcesRequest.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamResourceEntitlementInput.fromJson(map);
      })())
            .whereType<UpstreamResourceEntitlementInput>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
    };
  }
}

class ReplaceUpstreamAccountResourcesRequest {
  final List<UpstreamResourceEntitlementInput> items;

  ReplaceUpstreamAccountResourcesRequest({
    required this.items
  });

  factory ReplaceUpstreamAccountResourcesRequest.fromJson(Map<String, dynamic> json) {
    return ReplaceUpstreamAccountResourcesRequest(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('ReplaceUpstreamAccountResourcesRequest.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamResourceEntitlementInput.fromJson(map);
      })())
            .whereType<UpstreamResourceEntitlementInput>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
    };
  }
}

class ReplaceUpstreamSupplierAuthMethodsRequest {
  final List<UpstreamSupplierAuthMethodInput> items;

  ReplaceUpstreamSupplierAuthMethodsRequest({
    required this.items
  });

  factory ReplaceUpstreamSupplierAuthMethodsRequest.fromJson(Map<String, dynamic> json) {
    return ReplaceUpstreamSupplierAuthMethodsRequest(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('ReplaceUpstreamSupplierAuthMethodsRequest.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamSupplierAuthMethodInput.fromJson(map);
      })())
            .whereType<UpstreamSupplierAuthMethodInput>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
    };
  }
}

class ReplaceUpstreamSupplierEndpointsRequest {
  final List<UpstreamSupplierEndpointInput> items;

  ReplaceUpstreamSupplierEndpointsRequest({
    required this.items
  });

  factory ReplaceUpstreamSupplierEndpointsRequest.fromJson(Map<String, dynamic> json) {
    return ReplaceUpstreamSupplierEndpointsRequest(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('ReplaceUpstreamSupplierEndpointsRequest.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamSupplierEndpointInput.fromJson(map);
      })())
            .whereType<UpstreamSupplierEndpointInput>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
    };
  }
}

class ReplaceUpstreamSupplierResourcesRequest {
  final List<UpstreamResourceEntitlementInput> items;

  ReplaceUpstreamSupplierResourcesRequest({
    required this.items
  });

  factory ReplaceUpstreamSupplierResourcesRequest.fromJson(Map<String, dynamic> json) {
    return ReplaceUpstreamSupplierResourcesRequest(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('ReplaceUpstreamSupplierResourcesRequest.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamResourceEntitlementInput.fromJson(map);
      })())
            .whereType<UpstreamResourceEntitlementInput>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
    };
  }
}

class RulesCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  RulesCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory RulesCreateResult.fromJson(Map<String, dynamic> json) {
    return RulesCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('RulesCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('RulesCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class RulesListResult {
  final int code;
  final dynamic data;
  final String traceId;

  RulesListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory RulesListResult.fromJson(Map<String, dynamic> json) {
    return RulesListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('RulesListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('RulesListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class RulesUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  RulesUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory RulesUpdateResult.fromJson(Map<String, dynamic> json) {
    return RulesUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('RulesUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('RulesUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class RuntimeRegionSettingsRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  RuntimeRegionSettingsRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory RuntimeRegionSettingsRetrieveResult.fromJson(Map<String, dynamic> json) {
    return RuntimeRegionSettingsRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('RuntimeRegionSettingsRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('RuntimeRegionSettingsRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class RuntimeRegionSettingsUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  RuntimeRegionSettingsUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory RuntimeRegionSettingsUpdateResult.fromJson(Map<String, dynamic> json) {
    return RuntimeRegionSettingsUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('RuntimeRegionSettingsUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('RuntimeRegionSettingsUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class SdkWorkApiResponse {
  final int code;
  final dynamic data;
  final String traceId;

  SdkWorkApiResponse({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory SdkWorkApiResponse.fromJson(Map<String, dynamic> json) {
    return SdkWorkApiResponse(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('SdkWorkApiResponse.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('SdkWorkApiResponse.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class SdkWorkCommandData {
  final bool accepted;
  final String? resourceId;
  final String? status;

  SdkWorkCommandData({
    required this.accepted,
    this.resourceId,
    this.status
  });

  factory SdkWorkCommandData.fromJson(Map<String, dynamic> json) {
    return SdkWorkCommandData(
      accepted: (() {
        final value = json['accepted'];
        if (value is! bool) {
          throw FormatException('SdkWorkCommandData.accepted is required');
        }
        return value;
      })(),
      resourceId: json['resourceId']?.toString(),
      status: json['status']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accepted': accepted,
      'resourceId': resourceId,
      'status': status,
    };
  }
}

class SdkWorkCommandResponse {
  final int code;
  final dynamic data;
  final String traceId;

  SdkWorkCommandResponse({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory SdkWorkCommandResponse.fromJson(Map<String, dynamic> json) {
    return SdkWorkCommandResponse(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('SdkWorkCommandResponse.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('SdkWorkCommandResponse.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class SdkWorkListResponse {
  final int code;
  final dynamic data;
  final String traceId;

  SdkWorkListResponse({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory SdkWorkListResponse.fromJson(Map<String, dynamic> json) {
    return SdkWorkListResponse(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('SdkWorkListResponse.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('SdkWorkListResponse.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class SdkWorkPageData {
  final List<Map<String, dynamic>> items;
  final PageInfo pageInfo;

  SdkWorkPageData({
    required this.items,
    required this.pageInfo
  });

  factory SdkWorkPageData.fromJson(Map<String, dynamic> json) {
    return SdkWorkPageData(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('SdkWorkPageData.items is required');
        }
        return list
            .map((item) => _sdkworkAsMap(item))
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('SdkWorkPageData.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class SdkWorkResourceData {
  final Map<String, dynamic> item;

  SdkWorkResourceData({
    required this.item
  });

  factory SdkWorkResourceData.fromJson(Map<String, dynamic> json) {
    return SdkWorkResourceData(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('SdkWorkResourceData.item is required');
        }
        return map;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item,
    };
  }
}

class SdkWorkResourceResponse {
  final int code;
  final dynamic data;
  final String traceId;

  SdkWorkResourceResponse({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory SdkWorkResourceResponse.fromJson(Map<String, dynamic> json) {
    return SdkWorkResourceResponse(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('SdkWorkResourceResponse.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('SdkWorkResourceResponse.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ServiceNodesCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  ServiceNodesCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ServiceNodesCreateResult.fromJson(Map<String, dynamic> json) {
    return ServiceNodesCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ServiceNodesCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ServiceNodesCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ServiceNodesListResult {
  final int code;
  final dynamic data;
  final String traceId;

  ServiceNodesListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ServiceNodesListResult.fromJson(Map<String, dynamic> json) {
    return ServiceNodesListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ServiceNodesListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ServiceNodesListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ServiceNodesStatusUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  ServiceNodesStatusUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ServiceNodesStatusUpdateResult.fromJson(Map<String, dynamic> json) {
    return ServiceNodesStatusUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ServiceNodesStatusUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ServiceNodesStatusUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ServiceNodesUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  ServiceNodesUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ServiceNodesUpdateResult.fromJson(Map<String, dynamic> json) {
    return ServiceNodesUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ServiceNodesUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ServiceNodesUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ServiceRegistryDiscoverRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  ServiceRegistryDiscoverRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ServiceRegistryDiscoverRetrieveResult.fromJson(Map<String, dynamic> json) {
    return ServiceRegistryDiscoverRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ServiceRegistryDiscoverRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ServiceRegistryDiscoverRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ServiceRegistryInstancesCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  ServiceRegistryInstancesCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ServiceRegistryInstancesCreateResult.fromJson(Map<String, dynamic> json) {
    return ServiceRegistryInstancesCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ServiceRegistryInstancesCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ServiceRegistryInstancesCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ServiceRegistryInstancesRenewUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  ServiceRegistryInstancesRenewUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ServiceRegistryInstancesRenewUpdateResult.fromJson(Map<String, dynamic> json) {
    return ServiceRegistryInstancesRenewUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ServiceRegistryInstancesRenewUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ServiceRegistryInstancesRenewUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ServiceRegistryListResult {
  final int code;
  final dynamic data;
  final String traceId;

  ServiceRegistryListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ServiceRegistryListResult.fromJson(Map<String, dynamic> json) {
    return ServiceRegistryListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ServiceRegistryListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ServiceRegistryListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class ServiceRegistryServicesRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  ServiceRegistryServicesRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory ServiceRegistryServicesRetrieveResult.fromJson(Map<String, dynamic> json) {
    return ServiceRegistryServicesRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('ServiceRegistryServicesRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('ServiceRegistryServicesRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class SettingsRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  SettingsRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory SettingsRetrieveResult.fromJson(Map<String, dynamic> json) {
    return SettingsRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('SettingsRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('SettingsRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class SettingsUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  SettingsUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory SettingsUpdateResult.fromJson(Map<String, dynamic> json) {
    return SettingsUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('SettingsUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('SettingsUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class SiteSettingsRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  SiteSettingsRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory SiteSettingsRetrieveResult.fromJson(Map<String, dynamic> json) {
    return SiteSettingsRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('SiteSettingsRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('SiteSettingsRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class SiteSettingsUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  SiteSettingsUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory SiteSettingsUpdateResult.fromJson(Map<String, dynamic> json) {
    return SiteSettingsUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('SiteSettingsUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('SiteSettingsUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class TokenLimitRuleItem {
  final double burst;
  final String id;
  final String keyPrefix;
  final double rpd;
  final double rps;
  final String status;
  final String user;

  TokenLimitRuleItem({
    required this.burst,
    required this.id,
    required this.keyPrefix,
    required this.rpd,
    required this.rps,
    required this.status,
    required this.user
  });

  factory TokenLimitRuleItem.fromJson(Map<String, dynamic> json) {
    return TokenLimitRuleItem(
      burst: (() {
        final value = json['burst'];
        if (value is! num) {
          throw FormatException('TokenLimitRuleItem.burst is required');
        }
        return value.toDouble();
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('TokenLimitRuleItem.id is required');
        }
        return value;
      })(),
      keyPrefix: (() {
        final value = json['keyPrefix']?.toString();
        if (value == null) {
          throw FormatException('TokenLimitRuleItem.keyPrefix is required');
        }
        return value;
      })(),
      rpd: (() {
        final value = json['rpd'];
        if (value is! num) {
          throw FormatException('TokenLimitRuleItem.rpd is required');
        }
        return value.toDouble();
      })(),
      rps: (() {
        final value = json['rps'];
        if (value is! num) {
          throw FormatException('TokenLimitRuleItem.rps is required');
        }
        return value.toDouble();
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('TokenLimitRuleItem.status is required');
        }
        return value;
      })(),
      user: (() {
        final value = json['user']?.toString();
        if (value == null) {
          throw FormatException('TokenLimitRuleItem.user is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'burst': burst,
      'id': id,
      'keyPrefix': keyPrefix,
      'rpd': rpd,
      'rps': rps,
      'status': status,
      'user': user,
    };
  }
}

class TokenLimitRulePage {
  final List<Map<String, dynamic>> items;
  final PageInfo pageInfo;

  TokenLimitRulePage({
    required this.items,
    required this.pageInfo
  });

  factory TokenLimitRulePage.fromJson(Map<String, dynamic> json) {
    return TokenLimitRulePage(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('TokenLimitRulePage.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, nestedItem) {
          final deserialized = nestedItem?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })())
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('TokenLimitRulePage.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.map((key, nestedItem) => MapEntry(key, nestedItem))).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class UpdatePaymentProviderRequest {
  final String? displayName;
  final Map<String, String>? displayNameI18n;
  final String reason;
  final String? sortOrder;
  final String? status;

  UpdatePaymentProviderRequest({
    this.displayName,
    this.displayNameI18n,
    required this.reason,
    this.sortOrder,
    this.status
  });

  factory UpdatePaymentProviderRequest.fromJson(Map<String, dynamic> json) {
    return UpdatePaymentProviderRequest(
      displayName: json['displayName']?.toString(),
      displayNameI18n: (() {
        final map = _sdkworkAsMap(json['displayNameI18n']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      reason: (() {
        final value = json['reason']?.toString();
        if (value == null) {
          throw FormatException('UpdatePaymentProviderRequest.reason is required');
        }
        return value;
      })(),
      sortOrder: json['sortOrder']?.toString(),
      status: json['status']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'displayName': displayName,
      'displayNameI18n': displayNameI18n?.map((key, item) => MapEntry(key, item)),
      'reason': reason,
      'sortOrder': sortOrder,
      'status': status,
    };
  }
}

class UpdateUpstreamAccountGroupRequest {
  final UpstreamAccountGroupBillingSchedule? billingSchedule;
  final String? description;
  final int? environment;
  final String? fallbackMode;
  final String? groupName;
  final String? groupType;
  final bool? isDefault;
  final List<String>? modalities;
  final List<Map<String, dynamic>>? modelBlacklist;
  final List<Map<String, dynamic>>? modelWhitelist;
  final int? priority;
  final String? routingStrategy;
  final String? saleMultiplier;
  final int? status;
  final List<Map<String, dynamic>>? supportedModels;
  final List<String>? supportedVendors;
  final List<String>? tags;

  UpdateUpstreamAccountGroupRequest({
    this.billingSchedule,
    this.description,
    this.environment,
    this.fallbackMode,
    this.groupName,
    this.groupType,
    this.isDefault,
    this.modalities,
    this.modelBlacklist,
    this.modelWhitelist,
    this.priority,
    this.routingStrategy,
    this.saleMultiplier,
    this.status,
    this.supportedModels,
    this.supportedVendors,
    this.tags
  });

  factory UpdateUpstreamAccountGroupRequest.fromJson(Map<String, dynamic> json) {
    return UpdateUpstreamAccountGroupRequest(
      billingSchedule: (() {
        final map = _sdkworkAsMap(json['billingSchedule']);
        return map == null ? null : UpstreamAccountGroupBillingSchedule.fromJson(map);
      })(),
      description: json['description']?.toString(),
      environment: json['environment'] is int ? json['environment'] : null,
      fallbackMode: json['fallbackMode']?.toString(),
      groupName: json['groupName']?.toString(),
      groupType: json['groupType']?.toString(),
      isDefault: json['isDefault'] is bool ? json['isDefault'] : null,
      modalities: (() {
        final list = _sdkworkAsList(json['modalities']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      modelBlacklist: (() {
        final list = _sdkworkAsList(json['modelBlacklist']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => _sdkworkAsMap(item))
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      modelWhitelist: (() {
        final list = _sdkworkAsList(json['modelWhitelist']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => _sdkworkAsMap(item))
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      priority: json['priority'] is int ? json['priority'] : null,
      routingStrategy: json['routingStrategy']?.toString(),
      saleMultiplier: json['saleMultiplier']?.toString(),
      status: json['status'] is int ? json['status'] : null,
      supportedModels: (() {
        final list = _sdkworkAsList(json['supportedModels']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => _sdkworkAsMap(item))
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      supportedVendors: (() {
        final list = _sdkworkAsList(json['supportedVendors']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      tags: (() {
        final list = _sdkworkAsList(json['tags']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'billingSchedule': billingSchedule?.toJson(),
      'description': description,
      'environment': environment,
      'fallbackMode': fallbackMode,
      'groupName': groupName,
      'groupType': groupType,
      'isDefault': isDefault,
      'modalities': modalities?.map((item) => item).toList(),
      'modelBlacklist': modelBlacklist?.map((item) => item).toList(),
      'modelWhitelist': modelWhitelist?.map((item) => item).toList(),
      'priority': priority,
      'routingStrategy': routingStrategy,
      'saleMultiplier': saleMultiplier,
      'status': status,
      'supportedModels': supportedModels?.map((item) => item).toList(),
      'supportedVendors': supportedVendors?.map((item) => item).toList(),
      'tags': tags?.map((item) => item).toList(),
    };
  }
}

class UpdateUpstreamAccountGroupTagRequest {
  final String? colorToken;
  final Map<String, String>? labelI18n;
  final int? sortOrder;
  final int? status;
  final String? tagCode;

  UpdateUpstreamAccountGroupTagRequest({
    this.colorToken,
    this.labelI18n,
    this.sortOrder,
    this.status,
    this.tagCode
  });

  factory UpdateUpstreamAccountGroupTagRequest.fromJson(Map<String, dynamic> json) {
    return UpdateUpstreamAccountGroupTagRequest(
      colorToken: json['colorToken']?.toString(),
      labelI18n: (() {
        final map = _sdkworkAsMap(json['labelI18n']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      sortOrder: json['sortOrder'] is int ? json['sortOrder'] : null,
      status: json['status'] is int ? json['status'] : null,
      tagCode: json['tagCode']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'colorToken': colorToken,
      'labelI18n': labelI18n?.map((key, item) => MapEntry(key, item)),
      'sortOrder': sortOrder,
      'status': status,
      'tagCode': tagCode,
    };
  }
}

class UpdateUpstreamAccountRequest {
  final String? accountName;
  final String? accountType;
  final String? authMethodCode;
  final String? contractCostMultiplier;
  final String? defaultBaseUrl;
  final int? environment;
  final String? externalAccountId;
  final List<CreateUpstreamAccountMembershipInput>? memberships;
  final bool? mockEnabled;
  final String? preferredEndpointId;
  final List<LlmProtocolConfig>? protocols;
  final String? quotaLimit;
  final String? regionCode;
  final String? rpmLimit;
  final int? status;
  final String? supplierId;
  final int? timeoutMs;
  final String? upstreamBalanceCurrency;

  UpdateUpstreamAccountRequest({
    this.accountName,
    this.accountType,
    this.authMethodCode,
    this.contractCostMultiplier,
    this.defaultBaseUrl,
    this.environment,
    this.externalAccountId,
    this.memberships,
    this.mockEnabled,
    this.preferredEndpointId,
    this.protocols,
    this.quotaLimit,
    this.regionCode,
    this.rpmLimit,
    this.status,
    this.supplierId,
    this.timeoutMs,
    this.upstreamBalanceCurrency
  });

  factory UpdateUpstreamAccountRequest.fromJson(Map<String, dynamic> json) {
    return UpdateUpstreamAccountRequest(
      accountName: json['accountName']?.toString(),
      accountType: json['accountType']?.toString(),
      authMethodCode: json['authMethodCode']?.toString(),
      contractCostMultiplier: json['contractCostMultiplier']?.toString(),
      defaultBaseUrl: json['defaultBaseUrl']?.toString(),
      environment: json['environment'] is int ? json['environment'] : null,
      externalAccountId: json['externalAccountId']?.toString(),
      memberships: (() {
        final list = _sdkworkAsList(json['memberships']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : CreateUpstreamAccountMembershipInput.fromJson(map);
      })())
            .whereType<CreateUpstreamAccountMembershipInput>()
            .toList();
      })(),
      mockEnabled: json['mockEnabled'] is bool ? json['mockEnabled'] : null,
      preferredEndpointId: json['preferredEndpointId']?.toString(),
      protocols: (() {
        final list = _sdkworkAsList(json['protocols']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : LlmProtocolConfig.fromJson(map);
      })())
            .whereType<LlmProtocolConfig>()
            .toList();
      })(),
      quotaLimit: json['quotaLimit']?.toString(),
      regionCode: json['regionCode']?.toString(),
      rpmLimit: json['rpmLimit']?.toString(),
      status: json['status'] is int ? json['status'] : null,
      supplierId: json['supplierId']?.toString(),
      timeoutMs: json['timeoutMs'] is int ? json['timeoutMs'] : null,
      upstreamBalanceCurrency: json['upstreamBalanceCurrency']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accountName': accountName,
      'accountType': accountType,
      'authMethodCode': authMethodCode,
      'contractCostMultiplier': contractCostMultiplier,
      'defaultBaseUrl': defaultBaseUrl,
      'environment': environment,
      'externalAccountId': externalAccountId,
      'memberships': memberships?.map((item) => item.toJson()).toList(),
      'mockEnabled': mockEnabled,
      'preferredEndpointId': preferredEndpointId,
      'protocols': protocols?.map((item) => item.toJson()).toList(),
      'quotaLimit': quotaLimit,
      'regionCode': regionCode,
      'rpmLimit': rpmLimit,
      'status': status,
      'supplierId': supplierId,
      'timeoutMs': timeoutMs,
      'upstreamBalanceCurrency': upstreamBalanceCurrency,
    };
  }
}

class UpdateUpstreamSupplierRequest {
  final String? adapterCode;
  final String? defaultBaseUrl;
  final String? defaultVendorCode;
  final String? description;
  final String? displayName;
  final String? docsUrl;
  final int? environment;
  final List<UpstreamSupplierModelListEntry>? modelBlacklist;
  final List<UpstreamSupplierModelListEntry>? modelWhitelist;
  final List<LlmProtocolConfig>? protocols;
  final String? regionCode;
  final int? sortOrder;
  final int? status;
  final String? supplierName;
  final String? supplierType;
  final String? websiteUrl;

  UpdateUpstreamSupplierRequest({
    this.adapterCode,
    this.defaultBaseUrl,
    this.defaultVendorCode,
    this.description,
    this.displayName,
    this.docsUrl,
    this.environment,
    this.modelBlacklist,
    this.modelWhitelist,
    this.protocols,
    this.regionCode,
    this.sortOrder,
    this.status,
    this.supplierName,
    this.supplierType,
    this.websiteUrl
  });

  factory UpdateUpstreamSupplierRequest.fromJson(Map<String, dynamic> json) {
    return UpdateUpstreamSupplierRequest(
      adapterCode: json['adapterCode']?.toString(),
      defaultBaseUrl: json['defaultBaseUrl']?.toString(),
      defaultVendorCode: json['defaultVendorCode']?.toString(),
      description: json['description']?.toString(),
      displayName: json['displayName']?.toString(),
      docsUrl: json['docsUrl']?.toString(),
      environment: json['environment'] is int ? json['environment'] : null,
      modelBlacklist: (() {
        final list = _sdkworkAsList(json['modelBlacklist']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamSupplierModelListEntry.fromJson(map);
      })())
            .whereType<UpstreamSupplierModelListEntry>()
            .toList();
      })(),
      modelWhitelist: (() {
        final list = _sdkworkAsList(json['modelWhitelist']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamSupplierModelListEntry.fromJson(map);
      })())
            .whereType<UpstreamSupplierModelListEntry>()
            .toList();
      })(),
      protocols: (() {
        final list = _sdkworkAsList(json['protocols']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : LlmProtocolConfig.fromJson(map);
      })())
            .whereType<LlmProtocolConfig>()
            .toList();
      })(),
      regionCode: json['regionCode']?.toString(),
      sortOrder: json['sortOrder'] is int ? json['sortOrder'] : null,
      status: json['status'] is int ? json['status'] : null,
      supplierName: json['supplierName']?.toString(),
      supplierType: json['supplierType']?.toString(),
      websiteUrl: json['websiteUrl']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'adapterCode': adapterCode,
      'defaultBaseUrl': defaultBaseUrl,
      'defaultVendorCode': defaultVendorCode,
      'description': description,
      'displayName': displayName,
      'docsUrl': docsUrl,
      'environment': environment,
      'modelBlacklist': modelBlacklist?.map((item) => item.toJson()).toList(),
      'modelWhitelist': modelWhitelist?.map((item) => item.toJson()).toList(),
      'protocols': protocols?.map((item) => item.toJson()).toList(),
      'regionCode': regionCode,
      'sortOrder': sortOrder,
      'status': status,
      'supplierName': supplierName,
      'supplierType': supplierType,
      'websiteUrl': websiteUrl,
    };
  }
}

class UpstreamAccount {
  final String accountCode;
  final String accountName;
  final String accountType;
  final String authMethodCode;
  final String contractCostMultiplier;
  final String? defaultBaseUrl;
  final int? environment;
  final String? externalAccountId;
  final List<String> groupIds;
  final int healthStatus;
  final String id;
  final bool mockEnabled;
  final String? preferredEndpointId;
  final List<LlmProtocolConfig> protocols;
  final String? quotaLimit;
  final String? quotaUsed;
  final String? regionCode;
  final String? rpmLimit;
  final int status;
  final String supplierCode;
  final String supplierId;
  final int? timeoutMs;
  final String updatedAt;
  final String? upstreamBalanceAmount;
  final String? upstreamBalanceCurrency;
  final String uuid;
  final String version;

  UpstreamAccount({
    required this.accountCode,
    required this.accountName,
    required this.accountType,
    required this.authMethodCode,
    required this.contractCostMultiplier,
    required this.defaultBaseUrl,
    required this.environment,
    required this.externalAccountId,
    required this.groupIds,
    required this.healthStatus,
    required this.id,
    required this.mockEnabled,
    required this.preferredEndpointId,
    required this.protocols,
    required this.quotaLimit,
    required this.quotaUsed,
    required this.regionCode,
    required this.rpmLimit,
    required this.status,
    required this.supplierCode,
    required this.supplierId,
    required this.timeoutMs,
    required this.updatedAt,
    required this.upstreamBalanceAmount,
    required this.upstreamBalanceCurrency,
    required this.uuid,
    required this.version
  });

  factory UpstreamAccount.fromJson(Map<String, dynamic> json) {
    return UpstreamAccount(
      accountCode: (() {
        final value = json['accountCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccount.accountCode is required');
        }
        return value;
      })(),
      accountName: (() {
        final value = json['accountName']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccount.accountName is required');
        }
        return value;
      })(),
      accountType: (() {
        final value = json['accountType']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccount.accountType is required');
        }
        return value;
      })(),
      authMethodCode: (() {
        final value = json['authMethodCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccount.authMethodCode is required');
        }
        return value;
      })(),
      contractCostMultiplier: (() {
        final value = json['contractCostMultiplier']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccount.contractCostMultiplier is required');
        }
        return value;
      })(),
      defaultBaseUrl: (() {
        if (!json.containsKey('defaultBaseUrl')) {
          throw FormatException('UpstreamAccount.defaultBaseUrl is required');
        }
        final _sdkworkRequiredValue = json['defaultBaseUrl'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccount.defaultBaseUrl is required');
        }
        return value;
      })();
      })(),
      environment: (() {
        if (!json.containsKey('environment')) {
          throw FormatException('UpstreamAccount.environment is required');
        }
        final _sdkworkRequiredValue = json['environment'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue;
        if (value is! int) {
          throw FormatException('UpstreamAccount.environment is required');
        }
        return value;
      })();
      })(),
      externalAccountId: (() {
        if (!json.containsKey('externalAccountId')) {
          throw FormatException('UpstreamAccount.externalAccountId is required');
        }
        final _sdkworkRequiredValue = json['externalAccountId'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccount.externalAccountId is required');
        }
        return value;
      })();
      })(),
      groupIds: (() {
        final list = _sdkworkAsList(json['groupIds']);
        if (list == null) {
          throw FormatException('UpstreamAccount.groupIds is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      healthStatus: (() {
        final value = json['healthStatus'];
        if (value is! int) {
          throw FormatException('UpstreamAccount.healthStatus is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccount.id is required');
        }
        return value;
      })(),
      mockEnabled: (() {
        final value = json['mockEnabled'];
        if (value is! bool) {
          throw FormatException('UpstreamAccount.mockEnabled is required');
        }
        return value;
      })(),
      preferredEndpointId: (() {
        if (!json.containsKey('preferredEndpointId')) {
          throw FormatException('UpstreamAccount.preferredEndpointId is required');
        }
        final _sdkworkRequiredValue = json['preferredEndpointId'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccount.preferredEndpointId is required');
        }
        return value;
      })();
      })(),
      protocols: (() {
        final list = _sdkworkAsList(json['protocols']);
        if (list == null) {
          throw FormatException('UpstreamAccount.protocols is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : LlmProtocolConfig.fromJson(map);
      })())
            .whereType<LlmProtocolConfig>()
            .toList();
      })(),
      quotaLimit: (() {
        if (!json.containsKey('quotaLimit')) {
          throw FormatException('UpstreamAccount.quotaLimit is required');
        }
        final _sdkworkRequiredValue = json['quotaLimit'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccount.quotaLimit is required');
        }
        return value;
      })();
      })(),
      quotaUsed: (() {
        if (!json.containsKey('quotaUsed')) {
          throw FormatException('UpstreamAccount.quotaUsed is required');
        }
        final _sdkworkRequiredValue = json['quotaUsed'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccount.quotaUsed is required');
        }
        return value;
      })();
      })(),
      regionCode: (() {
        if (!json.containsKey('regionCode')) {
          throw FormatException('UpstreamAccount.regionCode is required');
        }
        final _sdkworkRequiredValue = json['regionCode'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccount.regionCode is required');
        }
        return value;
      })();
      })(),
      rpmLimit: (() {
        if (!json.containsKey('rpmLimit')) {
          throw FormatException('UpstreamAccount.rpmLimit is required');
        }
        final _sdkworkRequiredValue = json['rpmLimit'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccount.rpmLimit is required');
        }
        return value;
      })();
      })(),
      status: (() {
        final value = json['status'];
        if (value is! int) {
          throw FormatException('UpstreamAccount.status is required');
        }
        return value;
      })(),
      supplierCode: (() {
        final value = json['supplierCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccount.supplierCode is required');
        }
        return value;
      })(),
      supplierId: (() {
        final value = json['supplierId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccount.supplierId is required');
        }
        return value;
      })(),
      timeoutMs: (() {
        if (!json.containsKey('timeoutMs')) {
          throw FormatException('UpstreamAccount.timeoutMs is required');
        }
        final _sdkworkRequiredValue = json['timeoutMs'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue;
        if (value is! int) {
          throw FormatException('UpstreamAccount.timeoutMs is required');
        }
        return value;
      })();
      })(),
      updatedAt: (() {
        final value = json['updatedAt']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccount.updatedAt is required');
        }
        return value;
      })(),
      upstreamBalanceAmount: (() {
        if (!json.containsKey('upstreamBalanceAmount')) {
          throw FormatException('UpstreamAccount.upstreamBalanceAmount is required');
        }
        final _sdkworkRequiredValue = json['upstreamBalanceAmount'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccount.upstreamBalanceAmount is required');
        }
        return value;
      })();
      })(),
      upstreamBalanceCurrency: (() {
        if (!json.containsKey('upstreamBalanceCurrency')) {
          throw FormatException('UpstreamAccount.upstreamBalanceCurrency is required');
        }
        final _sdkworkRequiredValue = json['upstreamBalanceCurrency'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccount.upstreamBalanceCurrency is required');
        }
        return value;
      })();
      })(),
      uuid: (() {
        final value = json['uuid']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccount.uuid is required');
        }
        return value;
      })(),
      version: (() {
        final value = json['version']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccount.version is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accountCode': accountCode,
      'accountName': accountName,
      'accountType': accountType,
      'authMethodCode': authMethodCode,
      'contractCostMultiplier': contractCostMultiplier,
      'defaultBaseUrl': defaultBaseUrl,
      'environment': environment,
      'externalAccountId': externalAccountId,
      'groupIds': groupIds.map((item) => item).toList(),
      'healthStatus': healthStatus,
      'id': id,
      'mockEnabled': mockEnabled,
      'preferredEndpointId': preferredEndpointId,
      'protocols': protocols.map((item) => item.toJson()).toList(),
      'quotaLimit': quotaLimit,
      'quotaUsed': quotaUsed,
      'regionCode': regionCode,
      'rpmLimit': rpmLimit,
      'status': status,
      'supplierCode': supplierCode,
      'supplierId': supplierId,
      'timeoutMs': timeoutMs,
      'updatedAt': updatedAt,
      'upstreamBalanceAmount': upstreamBalanceAmount,
      'upstreamBalanceCurrency': upstreamBalanceCurrency,
      'uuid': uuid,
      'version': version,
    };
  }
}

class UpstreamAccountCredential {
  final String authMethodCode;
  final String credentialName;
  final String credentialVersion;
  final String? expiresAt;
  final String id;
  final bool isActive;
  final String? lastRotatedAt;
  final String? lastUsedAt;
  final String? lastVerifiedAt;
  final String? maskedLabel;
  final int priority;
  final int status;

  UpstreamAccountCredential({
    required this.authMethodCode,
    required this.credentialName,
    required this.credentialVersion,
    required this.expiresAt,
    required this.id,
    required this.isActive,
    required this.lastRotatedAt,
    required this.lastUsedAt,
    required this.lastVerifiedAt,
    required this.maskedLabel,
    required this.priority,
    required this.status
  });

  factory UpstreamAccountCredential.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountCredential(
      authMethodCode: (() {
        final value = json['authMethodCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountCredential.authMethodCode is required');
        }
        return value;
      })(),
      credentialName: (() {
        final value = json['credentialName']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountCredential.credentialName is required');
        }
        return value;
      })(),
      credentialVersion: (() {
        final value = json['credentialVersion']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountCredential.credentialVersion is required');
        }
        return value;
      })(),
      expiresAt: (() {
        if (!json.containsKey('expiresAt')) {
          throw FormatException('UpstreamAccountCredential.expiresAt is required');
        }
        final _sdkworkRequiredValue = json['expiresAt'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountCredential.expiresAt is required');
        }
        return value;
      })();
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountCredential.id is required');
        }
        return value;
      })(),
      isActive: (() {
        final value = json['isActive'];
        if (value is! bool) {
          throw FormatException('UpstreamAccountCredential.isActive is required');
        }
        return value;
      })(),
      lastRotatedAt: (() {
        if (!json.containsKey('lastRotatedAt')) {
          throw FormatException('UpstreamAccountCredential.lastRotatedAt is required');
        }
        final _sdkworkRequiredValue = json['lastRotatedAt'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountCredential.lastRotatedAt is required');
        }
        return value;
      })();
      })(),
      lastUsedAt: (() {
        if (!json.containsKey('lastUsedAt')) {
          throw FormatException('UpstreamAccountCredential.lastUsedAt is required');
        }
        final _sdkworkRequiredValue = json['lastUsedAt'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountCredential.lastUsedAt is required');
        }
        return value;
      })();
      })(),
      lastVerifiedAt: (() {
        if (!json.containsKey('lastVerifiedAt')) {
          throw FormatException('UpstreamAccountCredential.lastVerifiedAt is required');
        }
        final _sdkworkRequiredValue = json['lastVerifiedAt'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountCredential.lastVerifiedAt is required');
        }
        return value;
      })();
      })(),
      maskedLabel: (() {
        if (!json.containsKey('maskedLabel')) {
          throw FormatException('UpstreamAccountCredential.maskedLabel is required');
        }
        final _sdkworkRequiredValue = json['maskedLabel'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountCredential.maskedLabel is required');
        }
        return value;
      })();
      })(),
      priority: (() {
        final value = json['priority'];
        if (value is! int) {
          throw FormatException('UpstreamAccountCredential.priority is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status'];
        if (value is! int) {
          throw FormatException('UpstreamAccountCredential.status is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'authMethodCode': authMethodCode,
      'credentialName': credentialName,
      'credentialVersion': credentialVersion,
      'expiresAt': expiresAt,
      'id': id,
      'isActive': isActive,
      'lastRotatedAt': lastRotatedAt,
      'lastUsedAt': lastUsedAt,
      'lastVerifiedAt': lastVerifiedAt,
      'maskedLabel': maskedLabel,
      'priority': priority,
      'status': status,
    };
  }
}

class UpstreamAccountCredentialItemResponse {
  final UpstreamAccountCredential item;

  UpstreamAccountCredentialItemResponse({
    required this.item
  });

  factory UpstreamAccountCredentialItemResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountCredentialItemResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('UpstreamAccountCredentialItemResponse.item is required');
        }
        return UpstreamAccountCredential.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class UpstreamAccountCredentialListResponse {
  final List<UpstreamAccountCredential> items;
  final PageInfo pageInfo;

  UpstreamAccountCredentialListResponse({
    required this.items,
    required this.pageInfo
  });

  factory UpstreamAccountCredentialListResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountCredentialListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('UpstreamAccountCredentialListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamAccountCredential.fromJson(map);
      })())
            .whereType<UpstreamAccountCredential>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('UpstreamAccountCredentialListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class UpstreamAccountCredentialSecret {
  final String accountId;
  final String authMethodCode;
  final String credentialName;
  final String credentialVersion;
  final String id;
  final bool isActive;
  final String? maskedLabel;
  final String secret;
  final int status;

  UpstreamAccountCredentialSecret({
    required this.accountId,
    required this.authMethodCode,
    required this.credentialName,
    required this.credentialVersion,
    required this.id,
    required this.isActive,
    required this.maskedLabel,
    required this.secret,
    required this.status
  });

  factory UpstreamAccountCredentialSecret.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountCredentialSecret(
      accountId: (() {
        final value = json['accountId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountCredentialSecret.accountId is required');
        }
        return value;
      })(),
      authMethodCode: (() {
        final value = json['authMethodCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountCredentialSecret.authMethodCode is required');
        }
        return value;
      })(),
      credentialName: (() {
        final value = json['credentialName']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountCredentialSecret.credentialName is required');
        }
        return value;
      })(),
      credentialVersion: (() {
        final value = json['credentialVersion']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountCredentialSecret.credentialVersion is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountCredentialSecret.id is required');
        }
        return value;
      })(),
      isActive: (() {
        final value = json['isActive'];
        if (value is! bool) {
          throw FormatException('UpstreamAccountCredentialSecret.isActive is required');
        }
        return value;
      })(),
      maskedLabel: (() {
        if (!json.containsKey('maskedLabel')) {
          throw FormatException('UpstreamAccountCredentialSecret.maskedLabel is required');
        }
        final _sdkworkRequiredValue = json['maskedLabel'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountCredentialSecret.maskedLabel is required');
        }
        return value;
      })();
      })(),
      secret: (() {
        final value = json['secret']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountCredentialSecret.secret is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status'];
        if (value is! int) {
          throw FormatException('UpstreamAccountCredentialSecret.status is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accountId': accountId,
      'authMethodCode': authMethodCode,
      'credentialName': credentialName,
      'credentialVersion': credentialVersion,
      'id': id,
      'isActive': isActive,
      'maskedLabel': maskedLabel,
      'secret': secret,
      'status': status,
    };
  }
}

class UpstreamAccountCredentialSecretItemResponse {
  final UpstreamAccountCredentialSecret item;

  UpstreamAccountCredentialSecretItemResponse({
    required this.item
  });

  factory UpstreamAccountCredentialSecretItemResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountCredentialSecretItemResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('UpstreamAccountCredentialSecretItemResponse.item is required');
        }
        return UpstreamAccountCredentialSecret.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class UpstreamAccountGroup {
  final UpstreamAccountGroupBillingSchedule? billingSchedule;
  final String? description;
  final int? environment;
  final String fallbackMode;
  final String groupCode;
  final String groupName;
  final String? groupNameI18n;
  final String groupType;
  final String id;
  final bool isDefault;
  final List<String>? modalities;
  final List<UpstreamAccountGroupModelListEntry>? modelBlacklist;
  final List<UpstreamAccountGroupModelListEntry>? modelWhitelist;
  final int priority;
  final String routingStrategy;
  final String saleMultiplier;
  final int status;
  final List<UpstreamAccountGroupModelListEntry> supportedModels;
  final List<String> supportedVendors;
  final List<String> tags;
  final String version;

  UpstreamAccountGroup({
    this.billingSchedule,
    required this.description,
    required this.environment,
    required this.fallbackMode,
    required this.groupCode,
    required this.groupName,
    this.groupNameI18n,
    required this.groupType,
    required this.id,
    required this.isDefault,
    this.modalities,
    this.modelBlacklist,
    this.modelWhitelist,
    required this.priority,
    required this.routingStrategy,
    required this.saleMultiplier,
    required this.status,
    required this.supportedModels,
    required this.supportedVendors,
    required this.tags,
    required this.version
  });

  factory UpstreamAccountGroup.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroup(
      billingSchedule: (() {
        final map = _sdkworkAsMap(json['billingSchedule']);
        return map == null ? null : UpstreamAccountGroupBillingSchedule.fromJson(map);
      })(),
      description: (() {
        if (!json.containsKey('description')) {
          throw FormatException('UpstreamAccountGroup.description is required');
        }
        final _sdkworkRequiredValue = json['description'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroup.description is required');
        }
        return value;
      })();
      })(),
      environment: (() {
        if (!json.containsKey('environment')) {
          throw FormatException('UpstreamAccountGroup.environment is required');
        }
        final _sdkworkRequiredValue = json['environment'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue;
        if (value is! int) {
          throw FormatException('UpstreamAccountGroup.environment is required');
        }
        return value;
      })();
      })(),
      fallbackMode: (() {
        final value = json['fallbackMode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroup.fallbackMode is required');
        }
        return value;
      })(),
      groupCode: (() {
        final value = json['groupCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroup.groupCode is required');
        }
        return value;
      })(),
      groupName: (() {
        final value = json['groupName']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroup.groupName is required');
        }
        return value;
      })(),
      groupNameI18n: json['groupNameI18n']?.toString(),
      groupType: (() {
        final value = json['groupType']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroup.groupType is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroup.id is required');
        }
        return value;
      })(),
      isDefault: (() {
        final value = json['isDefault'];
        if (value is! bool) {
          throw FormatException('UpstreamAccountGroup.isDefault is required');
        }
        return value;
      })(),
      modalities: (() {
        final list = _sdkworkAsList(json['modalities']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      modelBlacklist: (() {
        final list = _sdkworkAsList(json['modelBlacklist']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamAccountGroupModelListEntry.fromJson(map);
      })())
            .whereType<UpstreamAccountGroupModelListEntry>()
            .toList();
      })(),
      modelWhitelist: (() {
        final list = _sdkworkAsList(json['modelWhitelist']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamAccountGroupModelListEntry.fromJson(map);
      })())
            .whereType<UpstreamAccountGroupModelListEntry>()
            .toList();
      })(),
      priority: (() {
        final value = json['priority'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroup.priority is required');
        }
        return value;
      })(),
      routingStrategy: (() {
        final value = json['routingStrategy']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroup.routingStrategy is required');
        }
        return value;
      })(),
      saleMultiplier: (() {
        final value = json['saleMultiplier']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroup.saleMultiplier is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroup.status is required');
        }
        return value;
      })(),
      supportedModels: (() {
        final list = _sdkworkAsList(json['supportedModels']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroup.supportedModels is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamAccountGroupModelListEntry.fromJson(map);
      })())
            .whereType<UpstreamAccountGroupModelListEntry>()
            .toList();
      })(),
      supportedVendors: (() {
        final list = _sdkworkAsList(json['supportedVendors']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroup.supportedVendors is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      tags: (() {
        final list = _sdkworkAsList(json['tags']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroup.tags is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      version: (() {
        final value = json['version']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroup.version is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'billingSchedule': billingSchedule?.toJson(),
      'description': description,
      'environment': environment,
      'fallbackMode': fallbackMode,
      'groupCode': groupCode,
      'groupName': groupName,
      'groupNameI18n': groupNameI18n,
      'groupType': groupType,
      'id': id,
      'isDefault': isDefault,
      'modalities': modalities?.map((item) => item).toList(),
      'modelBlacklist': modelBlacklist?.map((item) => item.toJson()).toList(),
      'modelWhitelist': modelWhitelist?.map((item) => item.toJson()).toList(),
      'priority': priority,
      'routingStrategy': routingStrategy,
      'saleMultiplier': saleMultiplier,
      'status': status,
      'supportedModels': supportedModels.map((item) => item.toJson()).toList(),
      'supportedVendors': supportedVendors.map((item) => item).toList(),
      'tags': tags.map((item) => item).toList(),
      'version': version,
    };
  }
}

class UpstreamAccountGroupBillingPeakWindow {
  final List<int> daysOfWeek;
  final int endDayOffset;
  final String endTime;
  final bool? holidayOnly;
  final String startTime;
  final String windowCode;

  UpstreamAccountGroupBillingPeakWindow({
    required this.daysOfWeek,
    required this.endDayOffset,
    required this.endTime,
    this.holidayOnly,
    required this.startTime,
    required this.windowCode
  });

  factory UpstreamAccountGroupBillingPeakWindow.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupBillingPeakWindow(
      daysOfWeek: (() {
        final list = _sdkworkAsList(json['daysOfWeek']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroupBillingPeakWindow.daysOfWeek is required');
        }
        return list
            .map((item) => item is int ? item : null)
            .whereType<int>()
            .toList();
      })(),
      endDayOffset: (() {
        final value = json['endDayOffset'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupBillingPeakWindow.endDayOffset is required');
        }
        return value;
      })(),
      endTime: (() {
        final value = json['endTime']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupBillingPeakWindow.endTime is required');
        }
        return value;
      })(),
      holidayOnly: json['holidayOnly'] is bool ? json['holidayOnly'] : null,
      startTime: (() {
        final value = json['startTime']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupBillingPeakWindow.startTime is required');
        }
        return value;
      })(),
      windowCode: (() {
        final value = json['windowCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupBillingPeakWindow.windowCode is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'daysOfWeek': daysOfWeek.map((item) => item).toList(),
      'endDayOffset': endDayOffset,
      'endTime': endTime,
      'holidayOnly': holidayOnly,
      'startTime': startTime,
      'windowCode': windowCode,
    };
  }
}

class UpstreamAccountGroupBillingSchedule {
  final List<String> holidayDates;
  final List<UpstreamAccountGroupBillingPeakWindow> peakWindows;
  final String timeZone;

  UpstreamAccountGroupBillingSchedule({
    required this.holidayDates,
    required this.peakWindows,
    required this.timeZone
  });

  factory UpstreamAccountGroupBillingSchedule.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupBillingSchedule(
      holidayDates: (() {
        final list = _sdkworkAsList(json['holidayDates']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroupBillingSchedule.holidayDates is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      peakWindows: (() {
        final list = _sdkworkAsList(json['peakWindows']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroupBillingSchedule.peakWindows is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamAccountGroupBillingPeakWindow.fromJson(map);
      })())
            .whereType<UpstreamAccountGroupBillingPeakWindow>()
            .toList();
      })(),
      timeZone: (() {
        final value = json['timeZone']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupBillingSchedule.timeZone is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'holidayDates': holidayDates.map((item) => item).toList(),
      'peakWindows': peakWindows.map((item) => item.toJson()).toList(),
      'timeZone': timeZone,
    };
  }
}

class UpstreamAccountGroupInitializationPreviewRequest {
  final List<Map<String, dynamic>>? existingModels;
  final String? groupType;
  final List<String> vendorCodes;

  UpstreamAccountGroupInitializationPreviewRequest({
    this.existingModels,
    this.groupType,
    required this.vendorCodes
  });

  factory UpstreamAccountGroupInitializationPreviewRequest.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupInitializationPreviewRequest(
      existingModels: (() {
        final list = _sdkworkAsList(json['existingModels']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => _sdkworkAsMap(item))
            .whereType<Map<String, dynamic>>()
            .toList();
      })(),
      groupType: json['groupType']?.toString(),
      vendorCodes: (() {
        final list = _sdkworkAsList(json['vendorCodes']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroupInitializationPreviewRequest.vendorCodes is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'existingModels': existingModels?.map((item) => item).toList(),
      'groupType': groupType,
      'vendorCodes': vendorCodes.map((item) => item).toList(),
    };
  }
}

class UpstreamAccountGroupInitializationPreviewResponse {
  final List<UpstreamAccountGroupModelListEntry> models;
  final List<String> vendors;

  UpstreamAccountGroupInitializationPreviewResponse({
    required this.models,
    required this.vendors
  });

  factory UpstreamAccountGroupInitializationPreviewResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupInitializationPreviewResponse(
      models: (() {
        final list = _sdkworkAsList(json['models']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroupInitializationPreviewResponse.models is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamAccountGroupModelListEntry.fromJson(map);
      })())
            .whereType<UpstreamAccountGroupModelListEntry>()
            .toList();
      })(),
      vendors: (() {
        final list = _sdkworkAsList(json['vendors']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroupInitializationPreviewResponse.vendors is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'models': models.map((item) => item.toJson()).toList(),
      'vendors': vendors.map((item) => item).toList(),
    };
  }
}

class UpstreamAccountGroupItemResponse {
  final UpstreamAccountGroup item;

  UpstreamAccountGroupItemResponse({
    required this.item
  });

  factory UpstreamAccountGroupItemResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupItemResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('UpstreamAccountGroupItemResponse.item is required');
        }
        return UpstreamAccountGroup.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class UpstreamAccountGroupListResponse {
  final List<UpstreamAccountGroup> items;
  final PageInfo pageInfo;

  UpstreamAccountGroupListResponse({
    required this.items,
    required this.pageInfo
  });

  factory UpstreamAccountGroupListResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroupListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamAccountGroup.fromJson(map);
      })())
            .whereType<UpstreamAccountGroup>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('UpstreamAccountGroupListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class UpstreamAccountGroupMember {
  final String accountCode;
  final String accountId;
  final String accountName;
  final bool enabled;
  final String id;
  final int priority;
  final int routingWeight;
  final int status;
  final List<UpstreamAccountGroupModelListEntry> supportedModels;

  UpstreamAccountGroupMember({
    required this.accountCode,
    required this.accountId,
    required this.accountName,
    required this.enabled,
    required this.id,
    required this.priority,
    required this.routingWeight,
    required this.status,
    required this.supportedModels
  });

  factory UpstreamAccountGroupMember.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupMember(
      accountCode: (() {
        final value = json['accountCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupMember.accountCode is required');
        }
        return value;
      })(),
      accountId: (() {
        final value = json['accountId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupMember.accountId is required');
        }
        return value;
      })(),
      accountName: (() {
        final value = json['accountName']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupMember.accountName is required');
        }
        return value;
      })(),
      enabled: (() {
        final value = json['enabled'];
        if (value is! bool) {
          throw FormatException('UpstreamAccountGroupMember.enabled is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupMember.id is required');
        }
        return value;
      })(),
      priority: (() {
        final value = json['priority'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupMember.priority is required');
        }
        return value;
      })(),
      routingWeight: (() {
        final value = json['routingWeight'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupMember.routingWeight is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupMember.status is required');
        }
        return value;
      })(),
      supportedModels: (() {
        final list = _sdkworkAsList(json['supportedModels']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroupMember.supportedModels is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamAccountGroupModelListEntry.fromJson(map);
      })())
            .whereType<UpstreamAccountGroupModelListEntry>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accountCode': accountCode,
      'accountId': accountId,
      'accountName': accountName,
      'enabled': enabled,
      'id': id,
      'priority': priority,
      'routingWeight': routingWeight,
      'status': status,
      'supportedModels': supportedModels.map((item) => item.toJson()).toList(),
    };
  }
}

class UpstreamAccountGroupMemberCollection {
  final String id;
  final List<UpstreamAccountGroupMember> items;

  UpstreamAccountGroupMemberCollection({
    required this.id,
    required this.items
  });

  factory UpstreamAccountGroupMemberCollection.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupMemberCollection(
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupMemberCollection.id is required');
        }
        return value;
      })(),
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroupMemberCollection.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamAccountGroupMember.fromJson(map);
      })())
            .whereType<UpstreamAccountGroupMember>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'id': id,
      'items': items.map((item) => item.toJson()).toList(),
    };
  }
}

class UpstreamAccountGroupMemberCollectionResponse {
  final UpstreamAccountGroupMemberCollection item;

  UpstreamAccountGroupMemberCollectionResponse({
    required this.item
  });

  factory UpstreamAccountGroupMemberCollectionResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupMemberCollectionResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('UpstreamAccountGroupMemberCollectionResponse.item is required');
        }
        return UpstreamAccountGroupMemberCollection.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class UpstreamAccountGroupMemberInput {
  final String accountId;
  final bool? enabled;
  final int? priority;
  final int? routingWeight;
  final int? status;
  final List<UpstreamAccountGroupModelListEntry>? supportedModels;

  UpstreamAccountGroupMemberInput({
    required this.accountId,
    this.enabled,
    this.priority,
    this.routingWeight,
    this.status,
    this.supportedModels
  });

  factory UpstreamAccountGroupMemberInput.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupMemberInput(
      accountId: (() {
        final value = json['accountId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupMemberInput.accountId is required');
        }
        return value;
      })(),
      enabled: json['enabled'] is bool ? json['enabled'] : null,
      priority: json['priority'] is int ? json['priority'] : null,
      routingWeight: json['routingWeight'] is int ? json['routingWeight'] : null,
      status: json['status'] is int ? json['status'] : null,
      supportedModels: (() {
        final list = _sdkworkAsList(json['supportedModels']);
        if (list == null) {
          return null;
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamAccountGroupModelListEntry.fromJson(map);
      })())
            .whereType<UpstreamAccountGroupModelListEntry>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accountId': accountId,
      'enabled': enabled,
      'priority': priority,
      'routingWeight': routingWeight,
      'status': status,
      'supportedModels': supportedModels?.map((item) => item.toJson()).toList(),
    };
  }
}

class UpstreamAccountGroupMemberListResponse {
  final List<UpstreamAccountGroupMember> items;
  final PageInfo pageInfo;

  UpstreamAccountGroupMemberListResponse({
    required this.items,
    required this.pageInfo
  });

  factory UpstreamAccountGroupMemberListResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupMemberListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroupMemberListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamAccountGroupMember.fromJson(map);
      })())
            .whereType<UpstreamAccountGroupMember>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('UpstreamAccountGroupMemberListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class UpstreamAccountGroupModelListEntry {
  final List<String> models;
  final String vendorCode;

  UpstreamAccountGroupModelListEntry({
    required this.models,
    required this.vendorCode
  });

  factory UpstreamAccountGroupModelListEntry.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupModelListEntry(
      models: (() {
        final list = _sdkworkAsList(json['models']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroupModelListEntry.models is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      vendorCode: (() {
        final value = json['vendorCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupModelListEntry.vendorCode is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'models': models.map((item) => item).toList(),
      'vendorCode': vendorCode,
    };
  }
}

class UpstreamAccountGroupResourceCollection {
  final String id;
  final List<UpstreamResourceEntitlement> items;

  UpstreamAccountGroupResourceCollection({
    required this.id,
    required this.items
  });

  factory UpstreamAccountGroupResourceCollection.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupResourceCollection(
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupResourceCollection.id is required');
        }
        return value;
      })(),
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroupResourceCollection.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamResourceEntitlement.fromJson(map);
      })())
            .whereType<UpstreamResourceEntitlement>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'id': id,
      'items': items.map((item) => item.toJson()).toList(),
    };
  }
}

class UpstreamAccountGroupResourceCollectionResponse {
  final UpstreamAccountGroupResourceCollection item;

  UpstreamAccountGroupResourceCollectionResponse({
    required this.item
  });

  factory UpstreamAccountGroupResourceCollectionResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupResourceCollectionResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('UpstreamAccountGroupResourceCollectionResponse.item is required');
        }
        return UpstreamAccountGroupResourceCollection.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class UpstreamAccountGroupResourceListResponse {
  final List<UpstreamResourceEntitlement> items;
  final PageInfo pageInfo;

  UpstreamAccountGroupResourceListResponse({
    required this.items,
    required this.pageInfo
  });

  factory UpstreamAccountGroupResourceListResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupResourceListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroupResourceListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamResourceEntitlement.fromJson(map);
      })())
            .whereType<UpstreamResourceEntitlement>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('UpstreamAccountGroupResourceListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class UpstreamAccountGroupResourcePrice {
  final String accountGroupCodeSnapshot;
  final String accountGroupId;
  final UpstreamAccountGroupBillingSchedule? billingSchedule;
  final String catalogKey;
  final String currencyCode;
  final String effectiveFrom;
  final String? effectiveTo;
  final String id;
  final String markupAmount;
  final String meterCode;
  final String multiplier;
  final String operationCode;
  final String priceMode;
  final String providerCode;
  final String regionCode;
  final String resourceType;
  final int status;
  final String? unitPriceOverride;
  final String uuid;

  UpstreamAccountGroupResourcePrice({
    required this.accountGroupCodeSnapshot,
    required this.accountGroupId,
    this.billingSchedule,
    required this.catalogKey,
    required this.currencyCode,
    required this.effectiveFrom,
    required this.effectiveTo,
    required this.id,
    required this.markupAmount,
    required this.meterCode,
    required this.multiplier,
    required this.operationCode,
    required this.priceMode,
    required this.providerCode,
    required this.regionCode,
    required this.resourceType,
    required this.status,
    required this.unitPriceOverride,
    required this.uuid
  });

  factory UpstreamAccountGroupResourcePrice.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupResourcePrice(
      accountGroupCodeSnapshot: (() {
        final value = json['accountGroupCodeSnapshot']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupResourcePrice.accountGroupCodeSnapshot is required');
        }
        return value;
      })(),
      accountGroupId: (() {
        final value = json['accountGroupId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupResourcePrice.accountGroupId is required');
        }
        return value;
      })(),
      billingSchedule: (() {
        final map = _sdkworkAsMap(json['billingSchedule']);
        return map == null ? null : UpstreamAccountGroupBillingSchedule.fromJson(map);
      })(),
      catalogKey: (() {
        final value = json['catalogKey']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupResourcePrice.catalogKey is required');
        }
        return value;
      })(),
      currencyCode: (() {
        final value = json['currencyCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupResourcePrice.currencyCode is required');
        }
        return value;
      })(),
      effectiveFrom: (() {
        final value = json['effectiveFrom']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupResourcePrice.effectiveFrom is required');
        }
        return value;
      })(),
      effectiveTo: (() {
        if (!json.containsKey('effectiveTo')) {
          throw FormatException('UpstreamAccountGroupResourcePrice.effectiveTo is required');
        }
        final _sdkworkRequiredValue = json['effectiveTo'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupResourcePrice.effectiveTo is required');
        }
        return value;
      })();
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupResourcePrice.id is required');
        }
        return value;
      })(),
      markupAmount: (() {
        final value = json['markupAmount']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupResourcePrice.markupAmount is required');
        }
        return value;
      })(),
      meterCode: (() {
        final value = json['meterCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupResourcePrice.meterCode is required');
        }
        return value;
      })(),
      multiplier: (() {
        final value = json['multiplier']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupResourcePrice.multiplier is required');
        }
        return value;
      })(),
      operationCode: (() {
        final value = json['operationCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupResourcePrice.operationCode is required');
        }
        return value;
      })(),
      priceMode: (() {
        final value = json['priceMode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupResourcePrice.priceMode is required');
        }
        return value;
      })(),
      providerCode: (() {
        final value = json['providerCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupResourcePrice.providerCode is required');
        }
        return value;
      })(),
      regionCode: (() {
        final value = json['regionCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupResourcePrice.regionCode is required');
        }
        return value;
      })(),
      resourceType: (() {
        final value = json['resourceType']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupResourcePrice.resourceType is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupResourcePrice.status is required');
        }
        return value;
      })(),
      unitPriceOverride: (() {
        if (!json.containsKey('unitPriceOverride')) {
          throw FormatException('UpstreamAccountGroupResourcePrice.unitPriceOverride is required');
        }
        final _sdkworkRequiredValue = json['unitPriceOverride'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupResourcePrice.unitPriceOverride is required');
        }
        return value;
      })();
      })(),
      uuid: (() {
        final value = json['uuid']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupResourcePrice.uuid is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accountGroupCodeSnapshot': accountGroupCodeSnapshot,
      'accountGroupId': accountGroupId,
      'billingSchedule': billingSchedule?.toJson(),
      'catalogKey': catalogKey,
      'currencyCode': currencyCode,
      'effectiveFrom': effectiveFrom,
      'effectiveTo': effectiveTo,
      'id': id,
      'markupAmount': markupAmount,
      'meterCode': meterCode,
      'multiplier': multiplier,
      'operationCode': operationCode,
      'priceMode': priceMode,
      'providerCode': providerCode,
      'regionCode': regionCode,
      'resourceType': resourceType,
      'status': status,
      'unitPriceOverride': unitPriceOverride,
      'uuid': uuid,
    };
  }
}

class UpstreamAccountGroupResourcePriceCollection {
  final String id;
  final List<UpstreamAccountGroupResourcePrice> items;

  UpstreamAccountGroupResourcePriceCollection({
    required this.id,
    required this.items
  });

  factory UpstreamAccountGroupResourcePriceCollection.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupResourcePriceCollection(
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupResourcePriceCollection.id is required');
        }
        return value;
      })(),
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroupResourcePriceCollection.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamAccountGroupResourcePrice.fromJson(map);
      })())
            .whereType<UpstreamAccountGroupResourcePrice>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'id': id,
      'items': items.map((item) => item.toJson()).toList(),
    };
  }
}

class UpstreamAccountGroupResourcePriceCollectionResponse {
  final UpstreamAccountGroupResourcePriceCollection item;

  UpstreamAccountGroupResourcePriceCollectionResponse({
    required this.item
  });

  factory UpstreamAccountGroupResourcePriceCollectionResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupResourcePriceCollectionResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('UpstreamAccountGroupResourcePriceCollectionResponse.item is required');
        }
        return UpstreamAccountGroupResourcePriceCollection.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class UpstreamAccountGroupResourcePriceInput {
  final UpstreamAccountGroupBillingSchedule? billingSchedule;
  final String? catalogKey;
  final String? currencyCode;
  final String? effectiveFrom;
  final String? effectiveTo;
  final String? id;
  final String? markupAmount;
  final String? meterCode;
  final String? multiplier;
  final String? operationCode;
  final String? priceMode;
  final String? providerCode;
  final String? regionCode;
  final String? resourceType;
  final String? unitPriceOverride;

  UpstreamAccountGroupResourcePriceInput({
    this.billingSchedule,
    this.catalogKey,
    this.currencyCode,
    this.effectiveFrom,
    this.effectiveTo,
    this.id,
    this.markupAmount,
    this.meterCode,
    this.multiplier,
    this.operationCode,
    this.priceMode,
    this.providerCode,
    this.regionCode,
    this.resourceType,
    this.unitPriceOverride
  });

  factory UpstreamAccountGroupResourcePriceInput.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupResourcePriceInput(
      billingSchedule: (() {
        final map = _sdkworkAsMap(json['billingSchedule']);
        return map == null ? null : UpstreamAccountGroupBillingSchedule.fromJson(map);
      })(),
      catalogKey: json['catalogKey']?.toString(),
      currencyCode: json['currencyCode']?.toString(),
      effectiveFrom: json['effectiveFrom']?.toString(),
      effectiveTo: json['effectiveTo']?.toString(),
      id: json['id']?.toString(),
      markupAmount: json['markupAmount']?.toString(),
      meterCode: json['meterCode']?.toString(),
      multiplier: json['multiplier']?.toString(),
      operationCode: json['operationCode']?.toString(),
      priceMode: json['priceMode']?.toString(),
      providerCode: json['providerCode']?.toString(),
      regionCode: json['regionCode']?.toString(),
      resourceType: json['resourceType']?.toString(),
      unitPriceOverride: json['unitPriceOverride']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'billingSchedule': billingSchedule?.toJson(),
      'catalogKey': catalogKey,
      'currencyCode': currencyCode,
      'effectiveFrom': effectiveFrom,
      'effectiveTo': effectiveTo,
      'id': id,
      'markupAmount': markupAmount,
      'meterCode': meterCode,
      'multiplier': multiplier,
      'operationCode': operationCode,
      'priceMode': priceMode,
      'providerCode': providerCode,
      'regionCode': regionCode,
      'resourceType': resourceType,
      'unitPriceOverride': unitPriceOverride,
    };
  }
}

class UpstreamAccountGroupResourcePriceListResponse {
  final List<UpstreamAccountGroupResourcePrice> items;
  final PageInfo pageInfo;

  UpstreamAccountGroupResourcePriceListResponse({
    required this.items,
    required this.pageInfo
  });

  factory UpstreamAccountGroupResourcePriceListResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupResourcePriceListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroupResourcePriceListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamAccountGroupResourcePrice.fromJson(map);
      })())
            .whereType<UpstreamAccountGroupResourcePrice>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('UpstreamAccountGroupResourcePriceListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class UpstreamAccountGroupRouteExplanation {
  final String accountGroupId;
  final String apiCode;
  final String apiKeyId;
  final String billingMeter;
  final List<UpstreamRouteExplainIssue> blockedReasons;
  final int candidateCount;
  final String capability;
  final String? catalogKey;
  final String groupCode;
  final String id;
  final String? model;
  final String pricingPlanCode;
  final bool ready;
  final String resourceCode;
  final List<UpstreamRouteExplainCandidate> selectedCandidates;
  final String source;
  final List<UpstreamRouteExplainIssue> warnings;

  UpstreamAccountGroupRouteExplanation({
    required this.accountGroupId,
    required this.apiCode,
    required this.apiKeyId,
    required this.billingMeter,
    required this.blockedReasons,
    required this.candidateCount,
    required this.capability,
    required this.catalogKey,
    required this.groupCode,
    required this.id,
    required this.model,
    required this.pricingPlanCode,
    required this.ready,
    required this.resourceCode,
    required this.selectedCandidates,
    required this.source,
    required this.warnings
  });

  factory UpstreamAccountGroupRouteExplanation.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupRouteExplanation(
      accountGroupId: (() {
        final value = json['accountGroupId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupRouteExplanation.accountGroupId is required');
        }
        return value;
      })(),
      apiCode: (() {
        final value = json['apiCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupRouteExplanation.apiCode is required');
        }
        return value;
      })(),
      apiKeyId: (() {
        final value = json['apiKeyId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupRouteExplanation.apiKeyId is required');
        }
        return value;
      })(),
      billingMeter: (() {
        final value = json['billingMeter']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupRouteExplanation.billingMeter is required');
        }
        return value;
      })(),
      blockedReasons: (() {
        final list = _sdkworkAsList(json['blockedReasons']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroupRouteExplanation.blockedReasons is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamRouteExplainIssue.fromJson(map);
      })())
            .whereType<UpstreamRouteExplainIssue>()
            .toList();
      })(),
      candidateCount: (() {
        final value = json['candidateCount'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupRouteExplanation.candidateCount is required');
        }
        return value;
      })(),
      capability: (() {
        final value = json['capability']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupRouteExplanation.capability is required');
        }
        return value;
      })(),
      catalogKey: (() {
        if (!json.containsKey('catalogKey')) {
          throw FormatException('UpstreamAccountGroupRouteExplanation.catalogKey is required');
        }
        final _sdkworkRequiredValue = json['catalogKey'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupRouteExplanation.catalogKey is required');
        }
        return value;
      })();
      })(),
      groupCode: (() {
        final value = json['groupCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupRouteExplanation.groupCode is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupRouteExplanation.id is required');
        }
        return value;
      })(),
      model: (() {
        if (!json.containsKey('model')) {
          throw FormatException('UpstreamAccountGroupRouteExplanation.model is required');
        }
        final _sdkworkRequiredValue = json['model'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupRouteExplanation.model is required');
        }
        return value;
      })();
      })(),
      pricingPlanCode: (() {
        final value = json['pricingPlanCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupRouteExplanation.pricingPlanCode is required');
        }
        return value;
      })(),
      ready: (() {
        final value = json['ready'];
        if (value is! bool) {
          throw FormatException('UpstreamAccountGroupRouteExplanation.ready is required');
        }
        return value;
      })(),
      resourceCode: (() {
        final value = json['resourceCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupRouteExplanation.resourceCode is required');
        }
        return value;
      })(),
      selectedCandidates: (() {
        final list = _sdkworkAsList(json['selectedCandidates']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroupRouteExplanation.selectedCandidates is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamRouteExplainCandidate.fromJson(map);
      })())
            .whereType<UpstreamRouteExplainCandidate>()
            .toList();
      })(),
      source: (() {
        final value = json['source']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupRouteExplanation.source is required');
        }
        return value;
      })(),
      warnings: (() {
        final list = _sdkworkAsList(json['warnings']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroupRouteExplanation.warnings is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamRouteExplainIssue.fromJson(map);
      })())
            .whereType<UpstreamRouteExplainIssue>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accountGroupId': accountGroupId,
      'apiCode': apiCode,
      'apiKeyId': apiKeyId,
      'billingMeter': billingMeter,
      'blockedReasons': blockedReasons.map((item) => item.toJson()).toList(),
      'candidateCount': candidateCount,
      'capability': capability,
      'catalogKey': catalogKey,
      'groupCode': groupCode,
      'id': id,
      'model': model,
      'pricingPlanCode': pricingPlanCode,
      'ready': ready,
      'resourceCode': resourceCode,
      'selectedCandidates': selectedCandidates.map((item) => item.toJson()).toList(),
      'source': source,
      'warnings': warnings.map((item) => item.toJson()).toList(),
    };
  }
}

class UpstreamAccountGroupRouteExplanationResponse {
  final UpstreamAccountGroupRouteExplanation item;

  UpstreamAccountGroupRouteExplanationResponse({
    required this.item
  });

  factory UpstreamAccountGroupRouteExplanationResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupRouteExplanationResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('UpstreamAccountGroupRouteExplanationResponse.item is required');
        }
        return UpstreamAccountGroupRouteExplanation.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class UpstreamAccountGroupTag {
  final String colorToken;
  final String id;
  final String labelI18n;
  final int sortOrder;
  final int status;
  final bool system;
  final String tagCode;
  final String updatedAt;
  final String uuid;
  final String version;

  UpstreamAccountGroupTag({
    required this.colorToken,
    required this.id,
    required this.labelI18n,
    required this.sortOrder,
    required this.status,
    required this.system,
    required this.tagCode,
    required this.updatedAt,
    required this.uuid,
    required this.version
  });

  factory UpstreamAccountGroupTag.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupTag(
      colorToken: (() {
        final value = json['colorToken']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupTag.colorToken is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupTag.id is required');
        }
        return value;
      })(),
      labelI18n: (() {
        final value = json['labelI18n']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupTag.labelI18n is required');
        }
        return value;
      })(),
      sortOrder: (() {
        final value = json['sortOrder'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupTag.sortOrder is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupTag.status is required');
        }
        return value;
      })(),
      system: (() {
        final value = json['system'];
        if (value is! bool) {
          throw FormatException('UpstreamAccountGroupTag.system is required');
        }
        return value;
      })(),
      tagCode: (() {
        final value = json['tagCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupTag.tagCode is required');
        }
        return value;
      })(),
      updatedAt: (() {
        final value = json['updatedAt']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupTag.updatedAt is required');
        }
        return value;
      })(),
      uuid: (() {
        final value = json['uuid']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupTag.uuid is required');
        }
        return value;
      })(),
      version: (() {
        final value = json['version']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupTag.version is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'colorToken': colorToken,
      'id': id,
      'labelI18n': labelI18n,
      'sortOrder': sortOrder,
      'status': status,
      'system': system,
      'tagCode': tagCode,
      'updatedAt': updatedAt,
      'uuid': uuid,
      'version': version,
    };
  }
}

class UpstreamAccountGroupTagListResponse {
  final List<UpstreamAccountGroupTag> items;
  final PageInfo pageInfo;

  UpstreamAccountGroupTagListResponse({
    required this.items,
    required this.pageInfo
  });

  factory UpstreamAccountGroupTagListResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupTagListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('UpstreamAccountGroupTagListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamAccountGroupTag.fromJson(map);
      })())
            .whereType<UpstreamAccountGroupTag>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('UpstreamAccountGroupTagListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class UpstreamAccountGroupTagsCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountGroupTagsCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountGroupTagsCreateResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupTagsCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupTagsCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupTagsCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountGroupTagsListResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountGroupTagsListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountGroupTagsListResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupTagsListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupTagsListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupTagsListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountGroupTagsUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountGroupTagsUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountGroupTagsUpdateResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupTagsUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupTagsUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupTagsUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountGroupsCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountGroupsCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountGroupsCreateResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupsCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupsCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupsCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountGroupsExplainResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountGroupsExplainResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountGroupsExplainResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupsExplainResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupsExplainResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupsExplainResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountGroupsInitializationPreviewResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountGroupsInitializationPreviewResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountGroupsInitializationPreviewResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupsInitializationPreviewResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupsInitializationPreviewResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupsInitializationPreviewResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountGroupsInitializeOfficialResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountGroupsInitializeOfficialResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountGroupsInitializeOfficialResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupsInitializeOfficialResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupsInitializeOfficialResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupsInitializeOfficialResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountGroupsListResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountGroupsListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountGroupsListResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupsListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupsListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupsListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountGroupsMembersListResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountGroupsMembersListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountGroupsMembersListResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupsMembersListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupsMembersListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupsMembersListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountGroupsMembersUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountGroupsMembersUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountGroupsMembersUpdateResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupsMembersUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupsMembersUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupsMembersUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountGroupsPricesListResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountGroupsPricesListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountGroupsPricesListResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupsPricesListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupsPricesListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupsPricesListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountGroupsPricesUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountGroupsPricesUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountGroupsPricesUpdateResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupsPricesUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupsPricesUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupsPricesUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountGroupsResourcesListResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountGroupsResourcesListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountGroupsResourcesListResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupsResourcesListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupsResourcesListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupsResourcesListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountGroupsResourcesUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountGroupsResourcesUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountGroupsResourcesUpdateResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupsResourcesUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupsResourcesUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupsResourcesUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountGroupsRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountGroupsRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountGroupsRetrieveResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupsRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupsRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupsRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountGroupsUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountGroupsUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountGroupsUpdateResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountGroupsUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountGroupsUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountGroupsUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountItemResponse {
  final UpstreamAccount item;

  UpstreamAccountItemResponse({
    required this.item
  });

  factory UpstreamAccountItemResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountItemResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('UpstreamAccountItemResponse.item is required');
        }
        return UpstreamAccount.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class UpstreamAccountListResponse {
  final List<UpstreamAccount> items;
  final PageInfo pageInfo;

  UpstreamAccountListResponse({
    required this.items,
    required this.pageInfo
  });

  factory UpstreamAccountListResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('UpstreamAccountListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamAccount.fromJson(map);
      })())
            .whereType<UpstreamAccount>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('UpstreamAccountListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class UpstreamAccountResourceCollection {
  final String id;
  final List<UpstreamResourceEntitlement> items;

  UpstreamAccountResourceCollection({
    required this.id,
    required this.items
  });

  factory UpstreamAccountResourceCollection.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountResourceCollection(
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountResourceCollection.id is required');
        }
        return value;
      })(),
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('UpstreamAccountResourceCollection.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamResourceEntitlement.fromJson(map);
      })())
            .whereType<UpstreamResourceEntitlement>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'id': id,
      'items': items.map((item) => item.toJson()).toList(),
    };
  }
}

class UpstreamAccountResourceCollectionResponse {
  final UpstreamAccountResourceCollection item;

  UpstreamAccountResourceCollectionResponse({
    required this.item
  });

  factory UpstreamAccountResourceCollectionResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountResourceCollectionResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('UpstreamAccountResourceCollectionResponse.item is required');
        }
        return UpstreamAccountResourceCollection.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class UpstreamAccountResourceListResponse {
  final List<UpstreamResourceEntitlement> items;
  final PageInfo pageInfo;

  UpstreamAccountResourceListResponse({
    required this.items,
    required this.pageInfo
  });

  factory UpstreamAccountResourceListResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountResourceListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('UpstreamAccountResourceListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamResourceEntitlement.fromJson(map);
      })())
            .whereType<UpstreamResourceEntitlement>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('UpstreamAccountResourceListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class UpstreamAccountVerification {
  final String accountId;
  final String credentialId;
  final String endpointId;
  final String id;
  final String latencyMs;
  final String message;
  final int? statusCode;
  final bool success;
  final String supplierCode;
  final String verifiedAt;

  UpstreamAccountVerification({
    required this.accountId,
    required this.credentialId,
    required this.endpointId,
    required this.id,
    required this.latencyMs,
    required this.message,
    required this.statusCode,
    required this.success,
    required this.supplierCode,
    required this.verifiedAt
  });

  factory UpstreamAccountVerification.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountVerification(
      accountId: (() {
        final value = json['accountId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountVerification.accountId is required');
        }
        return value;
      })(),
      credentialId: (() {
        final value = json['credentialId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountVerification.credentialId is required');
        }
        return value;
      })(),
      endpointId: (() {
        final value = json['endpointId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountVerification.endpointId is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountVerification.id is required');
        }
        return value;
      })(),
      latencyMs: (() {
        final value = json['latencyMs']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountVerification.latencyMs is required');
        }
        return value;
      })(),
      message: (() {
        final value = json['message']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountVerification.message is required');
        }
        return value;
      })(),
      statusCode: (() {
        if (!json.containsKey('statusCode')) {
          throw FormatException('UpstreamAccountVerification.statusCode is required');
        }
        final _sdkworkRequiredValue = json['statusCode'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue;
        if (value is! int) {
          throw FormatException('UpstreamAccountVerification.statusCode is required');
        }
        return value;
      })();
      })(),
      success: (() {
        final value = json['success'];
        if (value is! bool) {
          throw FormatException('UpstreamAccountVerification.success is required');
        }
        return value;
      })(),
      supplierCode: (() {
        final value = json['supplierCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountVerification.supplierCode is required');
        }
        return value;
      })(),
      verifiedAt: (() {
        final value = json['verifiedAt']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountVerification.verifiedAt is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accountId': accountId,
      'credentialId': credentialId,
      'endpointId': endpointId,
      'id': id,
      'latencyMs': latencyMs,
      'message': message,
      'statusCode': statusCode,
      'success': success,
      'supplierCode': supplierCode,
      'verifiedAt': verifiedAt,
    };
  }
}

class UpstreamAccountVerificationResponse {
  final UpstreamAccountVerification item;

  UpstreamAccountVerificationResponse({
    required this.item
  });

  factory UpstreamAccountVerificationResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountVerificationResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('UpstreamAccountVerificationResponse.item is required');
        }
        return UpstreamAccountVerification.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class UpstreamAccountsCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountsCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountsCreateResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountsCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountsCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountsCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountsCredentialsCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountsCredentialsCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountsCredentialsCreateResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountsCredentialsCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountsCredentialsCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountsCredentialsCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountsCredentialsListResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountsCredentialsListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountsCredentialsListResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountsCredentialsListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountsCredentialsListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountsCredentialsListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountsCredentialsReactivateResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountsCredentialsReactivateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountsCredentialsReactivateResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountsCredentialsReactivateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountsCredentialsReactivateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountsCredentialsReactivateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountsCredentialsSecretsRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountsCredentialsSecretsRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountsCredentialsSecretsRetrieveResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountsCredentialsSecretsRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountsCredentialsSecretsRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountsCredentialsSecretsRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountsDiscoverModelsResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountsDiscoverModelsResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountsDiscoverModelsResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountsDiscoverModelsResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountsDiscoverModelsResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountsDiscoverModelsResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountsInitializeDefaultsResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountsInitializeDefaultsResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountsInitializeDefaultsResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountsInitializeDefaultsResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountsInitializeDefaultsResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountsInitializeDefaultsResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountsListResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountsListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountsListResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountsListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountsListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountsListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountsResourcesListResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountsResourcesListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountsResourcesListResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountsResourcesListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountsResourcesListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountsResourcesListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountsResourcesUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountsResourcesUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountsResourcesUpdateResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountsResourcesUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountsResourcesUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountsResourcesUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountsRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountsRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountsRetrieveResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountsRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountsRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountsRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountsUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountsUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountsUpdateResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountsUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountsUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountsUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamAccountsVerifyResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamAccountsVerifyResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamAccountsVerifyResult.fromJson(Map<String, dynamic> json) {
    return UpstreamAccountsVerifyResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamAccountsVerifyResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamAccountsVerifyResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamRechargeBalance {
  final String amount;
  final String checkedAt;
  final String? currencyCode;
  final String frozen;
  final String unit;

  UpstreamRechargeBalance({
    required this.amount,
    required this.checkedAt,
    required this.currencyCode,
    required this.frozen,
    required this.unit
  });

  factory UpstreamRechargeBalance.fromJson(Map<String, dynamic> json) {
    return UpstreamRechargeBalance(
      amount: (() {
        final value = json['amount']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeBalance.amount is required');
        }
        return value;
      })(),
      checkedAt: (() {
        final value = json['checkedAt']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeBalance.checkedAt is required');
        }
        return value;
      })(),
      currencyCode: (() {
        if (!json.containsKey('currencyCode')) {
          throw FormatException('UpstreamRechargeBalance.currencyCode is required');
        }
        final _sdkworkRequiredValue = json['currencyCode'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeBalance.currencyCode is required');
        }
        return value;
      })();
      })(),
      frozen: (() {
        final value = json['frozen']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeBalance.frozen is required');
        }
        return value;
      })(),
      unit: (() {
        final value = json['unit']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeBalance.unit is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'amount': amount,
      'checkedAt': checkedAt,
      'currencyCode': currencyCode,
      'frozen': frozen,
      'unit': unit,
    };
  }
}

class UpstreamRechargeOption {
  final int bonusPoints;
  final String currencyCode;
  final int grantAmount;
  final String label;
  final String packageId;
  final int points;
  final String priceAmount;
  final bool recommended;

  UpstreamRechargeOption({
    required this.bonusPoints,
    required this.currencyCode,
    required this.grantAmount,
    required this.label,
    required this.packageId,
    required this.points,
    required this.priceAmount,
    required this.recommended
  });

  factory UpstreamRechargeOption.fromJson(Map<String, dynamic> json) {
    return UpstreamRechargeOption(
      bonusPoints: (() {
        final value = json['bonusPoints'];
        if (value is! int) {
          throw FormatException('UpstreamRechargeOption.bonusPoints is required');
        }
        return value;
      })(),
      currencyCode: (() {
        final value = json['currencyCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeOption.currencyCode is required');
        }
        return value;
      })(),
      grantAmount: (() {
        final value = json['grantAmount'];
        if (value is! int) {
          throw FormatException('UpstreamRechargeOption.grantAmount is required');
        }
        return value;
      })(),
      label: (() {
        final value = json['label']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeOption.label is required');
        }
        return value;
      })(),
      packageId: (() {
        final value = json['packageId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeOption.packageId is required');
        }
        return value;
      })(),
      points: (() {
        final value = json['points'];
        if (value is! int) {
          throw FormatException('UpstreamRechargeOption.points is required');
        }
        return value;
      })(),
      priceAmount: (() {
        final value = json['priceAmount']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeOption.priceAmount is required');
        }
        return value;
      })(),
      recommended: (() {
        final value = json['recommended'];
        if (value is! bool) {
          throw FormatException('UpstreamRechargeOption.recommended is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'bonusPoints': bonusPoints,
      'currencyCode': currencyCode,
      'grantAmount': grantAmount,
      'label': label,
      'packageId': packageId,
      'points': points,
      'priceAmount': priceAmount,
      'recommended': recommended,
    };
  }
}

class UpstreamRechargeOrder {
  final String amount;
  final String cashierUrl;
  final String createdAt;
  final String currencyCode;
  final String expiresAt;
  final String id;
  final String nextAction;
  final String orderId;
  final String orderNo;
  final String outTradeNo;
  final String? paidAt;
  final int points;
  final String qrCodePayload;
  final String status;

  UpstreamRechargeOrder({
    required this.amount,
    required this.cashierUrl,
    required this.createdAt,
    required this.currencyCode,
    required this.expiresAt,
    required this.id,
    required this.nextAction,
    required this.orderId,
    required this.orderNo,
    required this.outTradeNo,
    required this.paidAt,
    required this.points,
    required this.qrCodePayload,
    required this.status
  });

  factory UpstreamRechargeOrder.fromJson(Map<String, dynamic> json) {
    return UpstreamRechargeOrder(
      amount: (() {
        final value = json['amount']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeOrder.amount is required');
        }
        return value;
      })(),
      cashierUrl: (() {
        final value = json['cashierUrl']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeOrder.cashierUrl is required');
        }
        return value;
      })(),
      createdAt: (() {
        final value = json['createdAt']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeOrder.createdAt is required');
        }
        return value;
      })(),
      currencyCode: (() {
        final value = json['currencyCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeOrder.currencyCode is required');
        }
        return value;
      })(),
      expiresAt: (() {
        final value = json['expiresAt']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeOrder.expiresAt is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeOrder.id is required');
        }
        return value;
      })(),
      nextAction: (() {
        final value = json['nextAction']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeOrder.nextAction is required');
        }
        return value;
      })(),
      orderId: (() {
        final value = json['orderId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeOrder.orderId is required');
        }
        return value;
      })(),
      orderNo: (() {
        final value = json['orderNo']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeOrder.orderNo is required');
        }
        return value;
      })(),
      outTradeNo: (() {
        final value = json['outTradeNo']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeOrder.outTradeNo is required');
        }
        return value;
      })(),
      paidAt: (() {
        if (!json.containsKey('paidAt')) {
          throw FormatException('UpstreamRechargeOrder.paidAt is required');
        }
        final _sdkworkRequiredValue = json['paidAt'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeOrder.paidAt is required');
        }
        return value;
      })();
      })(),
      points: (() {
        final value = json['points'];
        if (value is! int) {
          throw FormatException('UpstreamRechargeOrder.points is required');
        }
        return value;
      })(),
      qrCodePayload: (() {
        final value = json['qrCodePayload']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeOrder.qrCodePayload is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRechargeOrder.status is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'amount': amount,
      'cashierUrl': cashierUrl,
      'createdAt': createdAt,
      'currencyCode': currencyCode,
      'expiresAt': expiresAt,
      'id': id,
      'nextAction': nextAction,
      'orderId': orderId,
      'orderNo': orderNo,
      'outTradeNo': outTradeNo,
      'paidAt': paidAt,
      'points': points,
      'qrCodePayload': qrCodePayload,
      'status': status,
    };
  }
}

class UpstreamResourceCatalogItem {
  final String? apiEndpointCode;
  final List<String> capabilities;
  final String? capability;
  final String displayName;
  final String? modalityCode;
  final String resourceCode;
  final String resourceType;
  final String? sortOrder;
  final String? vendorCode;

  UpstreamResourceCatalogItem({
    required this.apiEndpointCode,
    required this.capabilities,
    required this.capability,
    required this.displayName,
    required this.modalityCode,
    required this.resourceCode,
    required this.resourceType,
    required this.sortOrder,
    required this.vendorCode
  });

  factory UpstreamResourceCatalogItem.fromJson(Map<String, dynamic> json) {
    return UpstreamResourceCatalogItem(
      apiEndpointCode: (() {
        if (!json.containsKey('apiEndpointCode')) {
          throw FormatException('UpstreamResourceCatalogItem.apiEndpointCode is required');
        }
        final _sdkworkRequiredValue = json['apiEndpointCode'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamResourceCatalogItem.apiEndpointCode is required');
        }
        return value;
      })();
      })(),
      capabilities: (() {
        final list = _sdkworkAsList(json['capabilities']);
        if (list == null) {
          throw FormatException('UpstreamResourceCatalogItem.capabilities is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      capability: (() {
        if (!json.containsKey('capability')) {
          throw FormatException('UpstreamResourceCatalogItem.capability is required');
        }
        final _sdkworkRequiredValue = json['capability'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamResourceCatalogItem.capability is required');
        }
        return value;
      })();
      })(),
      displayName: (() {
        final value = json['displayName']?.toString();
        if (value == null) {
          throw FormatException('UpstreamResourceCatalogItem.displayName is required');
        }
        return value;
      })(),
      modalityCode: (() {
        if (!json.containsKey('modalityCode')) {
          throw FormatException('UpstreamResourceCatalogItem.modalityCode is required');
        }
        final _sdkworkRequiredValue = json['modalityCode'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamResourceCatalogItem.modalityCode is required');
        }
        return value;
      })();
      })(),
      resourceCode: (() {
        final value = json['resourceCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamResourceCatalogItem.resourceCode is required');
        }
        return value;
      })(),
      resourceType: (() {
        final value = json['resourceType']?.toString();
        if (value == null) {
          throw FormatException('UpstreamResourceCatalogItem.resourceType is required');
        }
        return value;
      })(),
      sortOrder: (() {
        if (!json.containsKey('sortOrder')) {
          throw FormatException('UpstreamResourceCatalogItem.sortOrder is required');
        }
        final _sdkworkRequiredValue = json['sortOrder'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamResourceCatalogItem.sortOrder is required');
        }
        return value;
      })();
      })(),
      vendorCode: (() {
        if (!json.containsKey('vendorCode')) {
          throw FormatException('UpstreamResourceCatalogItem.vendorCode is required');
        }
        final _sdkworkRequiredValue = json['vendorCode'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamResourceCatalogItem.vendorCode is required');
        }
        return value;
      })();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'apiEndpointCode': apiEndpointCode,
      'capabilities': capabilities.map((item) => item).toList(),
      'capability': capability,
      'displayName': displayName,
      'modalityCode': modalityCode,
      'resourceCode': resourceCode,
      'resourceType': resourceType,
      'sortOrder': sortOrder,
      'vendorCode': vendorCode,
    };
  }
}

class UpstreamResourceCatalogResponse {
  final List<UpstreamResourceGroupCatalogItem> resourceGroups;
  final List<UpstreamResourceCatalogItem> resources;

  UpstreamResourceCatalogResponse({
    required this.resourceGroups,
    required this.resources
  });

  factory UpstreamResourceCatalogResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamResourceCatalogResponse(
      resourceGroups: (() {
        final list = _sdkworkAsList(json['resourceGroups']);
        if (list == null) {
          throw FormatException('UpstreamResourceCatalogResponse.resourceGroups is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamResourceGroupCatalogItem.fromJson(map);
      })())
            .whereType<UpstreamResourceGroupCatalogItem>()
            .toList();
      })(),
      resources: (() {
        final list = _sdkworkAsList(json['resources']);
        if (list == null) {
          throw FormatException('UpstreamResourceCatalogResponse.resources is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamResourceCatalogItem.fromJson(map);
      })())
            .whereType<UpstreamResourceCatalogItem>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'resourceGroups': resourceGroups.map((item) => item.toJson()).toList(),
      'resources': resources.map((item) => item.toJson()).toList(),
    };
  }
}

class UpstreamResourceCatalogRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamResourceCatalogRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamResourceCatalogRetrieveResult.fromJson(Map<String, dynamic> json) {
    return UpstreamResourceCatalogRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamResourceCatalogRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamResourceCatalogRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamResourceEntitlement {
  final String grantType;
  final String id;
  final int priority;
  final String resourceCode;
  final String resourceGroupCode;
  final int status;

  UpstreamResourceEntitlement({
    required this.grantType,
    required this.id,
    required this.priority,
    required this.resourceCode,
    required this.resourceGroupCode,
    required this.status
  });

  factory UpstreamResourceEntitlement.fromJson(Map<String, dynamic> json) {
    return UpstreamResourceEntitlement(
      grantType: (() {
        final value = json['grantType']?.toString();
        if (value == null) {
          throw FormatException('UpstreamResourceEntitlement.grantType is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamResourceEntitlement.id is required');
        }
        return value;
      })(),
      priority: (() {
        final value = json['priority'];
        if (value is! int) {
          throw FormatException('UpstreamResourceEntitlement.priority is required');
        }
        return value;
      })(),
      resourceCode: (() {
        final value = json['resourceCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamResourceEntitlement.resourceCode is required');
        }
        return value;
      })(),
      resourceGroupCode: (() {
        final value = json['resourceGroupCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamResourceEntitlement.resourceGroupCode is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status'];
        if (value is! int) {
          throw FormatException('UpstreamResourceEntitlement.status is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'grantType': grantType,
      'id': id,
      'priority': priority,
      'resourceCode': resourceCode,
      'resourceGroupCode': resourceGroupCode,
      'status': status,
    };
  }
}

class UpstreamResourceEntitlementInput {
  final String? grantType;
  final int? priority;
  final String? resourceCode;
  final String? resourceGroupCode;
  final int? status;

  UpstreamResourceEntitlementInput({
    this.grantType,
    this.priority,
    this.resourceCode,
    this.resourceGroupCode,
    this.status
  });

  factory UpstreamResourceEntitlementInput.fromJson(Map<String, dynamic> json) {
    return UpstreamResourceEntitlementInput(
      grantType: json['grantType']?.toString(),
      priority: json['priority'] is int ? json['priority'] : null,
      resourceCode: json['resourceCode']?.toString(),
      resourceGroupCode: json['resourceGroupCode']?.toString(),
      status: json['status'] is int ? json['status'] : null
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'grantType': grantType,
      'priority': priority,
      'resourceCode': resourceCode,
      'resourceGroupCode': resourceGroupCode,
      'status': status,
    };
  }
}

class UpstreamResourceGroupCatalogItem {
  final List<String> capabilities;
  final String? description;
  final String groupCode;
  final String groupName;
  final String groupType;
  final String resourceCount;
  final String selectionMode;
  final String? sortOrder;
  final List<String> vendorCodes;

  UpstreamResourceGroupCatalogItem({
    required this.capabilities,
    required this.description,
    required this.groupCode,
    required this.groupName,
    required this.groupType,
    required this.resourceCount,
    required this.selectionMode,
    required this.sortOrder,
    required this.vendorCodes
  });

  factory UpstreamResourceGroupCatalogItem.fromJson(Map<String, dynamic> json) {
    return UpstreamResourceGroupCatalogItem(
      capabilities: (() {
        final list = _sdkworkAsList(json['capabilities']);
        if (list == null) {
          throw FormatException('UpstreamResourceGroupCatalogItem.capabilities is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      description: (() {
        if (!json.containsKey('description')) {
          throw FormatException('UpstreamResourceGroupCatalogItem.description is required');
        }
        final _sdkworkRequiredValue = json['description'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamResourceGroupCatalogItem.description is required');
        }
        return value;
      })();
      })(),
      groupCode: (() {
        final value = json['groupCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamResourceGroupCatalogItem.groupCode is required');
        }
        return value;
      })(),
      groupName: (() {
        final value = json['groupName']?.toString();
        if (value == null) {
          throw FormatException('UpstreamResourceGroupCatalogItem.groupName is required');
        }
        return value;
      })(),
      groupType: (() {
        final value = json['groupType']?.toString();
        if (value == null) {
          throw FormatException('UpstreamResourceGroupCatalogItem.groupType is required');
        }
        return value;
      })(),
      resourceCount: (() {
        final value = json['resourceCount']?.toString();
        if (value == null) {
          throw FormatException('UpstreamResourceGroupCatalogItem.resourceCount is required');
        }
        return value;
      })(),
      selectionMode: (() {
        final value = json['selectionMode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamResourceGroupCatalogItem.selectionMode is required');
        }
        return value;
      })(),
      sortOrder: (() {
        if (!json.containsKey('sortOrder')) {
          throw FormatException('UpstreamResourceGroupCatalogItem.sortOrder is required');
        }
        final _sdkworkRequiredValue = json['sortOrder'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamResourceGroupCatalogItem.sortOrder is required');
        }
        return value;
      })();
      })(),
      vendorCodes: (() {
        final list = _sdkworkAsList(json['vendorCodes']);
        if (list == null) {
          throw FormatException('UpstreamResourceGroupCatalogItem.vendorCodes is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'capabilities': capabilities.map((item) => item).toList(),
      'description': description,
      'groupCode': groupCode,
      'groupName': groupName,
      'groupType': groupType,
      'resourceCount': resourceCount,
      'selectionMode': selectionMode,
      'sortOrder': sortOrder,
      'vendorCodes': vendorCodes.map((item) => item).toList(),
    };
  }
}

class UpstreamRouteExplainCandidate {
  final String accountGroupCode;
  final String accountGroupId;
  final String accountId;
  final String apiCode;
  final String? catalogKey;
  final String kind;
  final String pricingPlanCode;
  final String? providerModel;
  final String regionCode;
  final String? requestedModel;
  final String supplierCode;
  final String? timeoutMs;

  UpstreamRouteExplainCandidate({
    required this.accountGroupCode,
    required this.accountGroupId,
    required this.accountId,
    required this.apiCode,
    required this.catalogKey,
    required this.kind,
    required this.pricingPlanCode,
    required this.providerModel,
    required this.regionCode,
    required this.requestedModel,
    required this.supplierCode,
    required this.timeoutMs
  });

  factory UpstreamRouteExplainCandidate.fromJson(Map<String, dynamic> json) {
    return UpstreamRouteExplainCandidate(
      accountGroupCode: (() {
        final value = json['accountGroupCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRouteExplainCandidate.accountGroupCode is required');
        }
        return value;
      })(),
      accountGroupId: (() {
        final value = json['accountGroupId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRouteExplainCandidate.accountGroupId is required');
        }
        return value;
      })(),
      accountId: (() {
        final value = json['accountId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRouteExplainCandidate.accountId is required');
        }
        return value;
      })(),
      apiCode: (() {
        final value = json['apiCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRouteExplainCandidate.apiCode is required');
        }
        return value;
      })(),
      catalogKey: (() {
        if (!json.containsKey('catalogKey')) {
          throw FormatException('UpstreamRouteExplainCandidate.catalogKey is required');
        }
        final _sdkworkRequiredValue = json['catalogKey'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamRouteExplainCandidate.catalogKey is required');
        }
        return value;
      })();
      })(),
      kind: (() {
        final value = json['kind']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRouteExplainCandidate.kind is required');
        }
        return value;
      })(),
      pricingPlanCode: (() {
        final value = json['pricingPlanCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRouteExplainCandidate.pricingPlanCode is required');
        }
        return value;
      })(),
      providerModel: (() {
        if (!json.containsKey('providerModel')) {
          throw FormatException('UpstreamRouteExplainCandidate.providerModel is required');
        }
        final _sdkworkRequiredValue = json['providerModel'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamRouteExplainCandidate.providerModel is required');
        }
        return value;
      })();
      })(),
      regionCode: (() {
        final value = json['regionCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRouteExplainCandidate.regionCode is required');
        }
        return value;
      })(),
      requestedModel: (() {
        if (!json.containsKey('requestedModel')) {
          throw FormatException('UpstreamRouteExplainCandidate.requestedModel is required');
        }
        final _sdkworkRequiredValue = json['requestedModel'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamRouteExplainCandidate.requestedModel is required');
        }
        return value;
      })();
      })(),
      supplierCode: (() {
        final value = json['supplierCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRouteExplainCandidate.supplierCode is required');
        }
        return value;
      })(),
      timeoutMs: (() {
        if (!json.containsKey('timeoutMs')) {
          throw FormatException('UpstreamRouteExplainCandidate.timeoutMs is required');
        }
        final _sdkworkRequiredValue = json['timeoutMs'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamRouteExplainCandidate.timeoutMs is required');
        }
        return value;
      })();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accountGroupCode': accountGroupCode,
      'accountGroupId': accountGroupId,
      'accountId': accountId,
      'apiCode': apiCode,
      'catalogKey': catalogKey,
      'kind': kind,
      'pricingPlanCode': pricingPlanCode,
      'providerModel': providerModel,
      'regionCode': regionCode,
      'requestedModel': requestedModel,
      'supplierCode': supplierCode,
      'timeoutMs': timeoutMs,
    };
  }
}

class UpstreamRouteExplainIssue {
  final String code;
  final String message;
  final String severity;

  UpstreamRouteExplainIssue({
    required this.code,
    required this.message,
    required this.severity
  });

  factory UpstreamRouteExplainIssue.fromJson(Map<String, dynamic> json) {
    return UpstreamRouteExplainIssue(
      code: (() {
        final value = json['code']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRouteExplainIssue.code is required');
        }
        return value;
      })(),
      message: (() {
        final value = json['message']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRouteExplainIssue.message is required');
        }
        return value;
      })(),
      severity: (() {
        final value = json['severity']?.toString();
        if (value == null) {
          throw FormatException('UpstreamRouteExplainIssue.severity is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'message': message,
      'severity': severity,
    };
  }
}

class UpstreamSupplier {
  final String adapterCode;
  final String? balanceAmount;
  final String? balanceCurrency;
  final String? balanceUpdatedAt;
  final String? defaultBaseUrl;
  final String? defaultVendorCode;
  final String? description;
  final String displayName;
  final String? docsUrl;
  final int environment;
  final int healthStatus;
  final String id;
  final List<UpstreamSupplierModelListEntry> modelBlacklist;
  final List<UpstreamSupplierModelListEntry> modelWhitelist;
  final String protocolCode;
  final List<LlmProtocolConfig> protocols;
  final String? regionCode;
  final int sortOrder;
  final int status;
  final String supplierCode;
  final String supplierName;
  final String supplierType;
  final String updatedAt;
  final String uuid;
  final String version;
  final String? websiteUrl;

  UpstreamSupplier({
    required this.adapterCode,
    required this.balanceAmount,
    required this.balanceCurrency,
    required this.balanceUpdatedAt,
    required this.defaultBaseUrl,
    required this.defaultVendorCode,
    required this.description,
    required this.displayName,
    required this.docsUrl,
    required this.environment,
    required this.healthStatus,
    required this.id,
    required this.modelBlacklist,
    required this.modelWhitelist,
    required this.protocolCode,
    required this.protocols,
    required this.regionCode,
    required this.sortOrder,
    required this.status,
    required this.supplierCode,
    required this.supplierName,
    required this.supplierType,
    required this.updatedAt,
    required this.uuid,
    required this.version,
    required this.websiteUrl
  });

  factory UpstreamSupplier.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplier(
      adapterCode: (() {
        final value = json['adapterCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplier.adapterCode is required');
        }
        return value;
      })(),
      balanceAmount: (() {
        if (!json.containsKey('balanceAmount')) {
          throw FormatException('UpstreamSupplier.balanceAmount is required');
        }
        final _sdkworkRequiredValue = json['balanceAmount'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplier.balanceAmount is required');
        }
        return value;
      })();
      })(),
      balanceCurrency: (() {
        if (!json.containsKey('balanceCurrency')) {
          throw FormatException('UpstreamSupplier.balanceCurrency is required');
        }
        final _sdkworkRequiredValue = json['balanceCurrency'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplier.balanceCurrency is required');
        }
        return value;
      })();
      })(),
      balanceUpdatedAt: (() {
        if (!json.containsKey('balanceUpdatedAt')) {
          throw FormatException('UpstreamSupplier.balanceUpdatedAt is required');
        }
        final _sdkworkRequiredValue = json['balanceUpdatedAt'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplier.balanceUpdatedAt is required');
        }
        return value;
      })();
      })(),
      defaultBaseUrl: (() {
        if (!json.containsKey('defaultBaseUrl')) {
          throw FormatException('UpstreamSupplier.defaultBaseUrl is required');
        }
        final _sdkworkRequiredValue = json['defaultBaseUrl'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplier.defaultBaseUrl is required');
        }
        return value;
      })();
      })(),
      defaultVendorCode: (() {
        if (!json.containsKey('defaultVendorCode')) {
          throw FormatException('UpstreamSupplier.defaultVendorCode is required');
        }
        final _sdkworkRequiredValue = json['defaultVendorCode'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplier.defaultVendorCode is required');
        }
        return value;
      })();
      })(),
      description: (() {
        if (!json.containsKey('description')) {
          throw FormatException('UpstreamSupplier.description is required');
        }
        final _sdkworkRequiredValue = json['description'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplier.description is required');
        }
        return value;
      })();
      })(),
      displayName: (() {
        final value = json['displayName']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplier.displayName is required');
        }
        return value;
      })(),
      docsUrl: (() {
        if (!json.containsKey('docsUrl')) {
          throw FormatException('UpstreamSupplier.docsUrl is required');
        }
        final _sdkworkRequiredValue = json['docsUrl'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplier.docsUrl is required');
        }
        return value;
      })();
      })(),
      environment: (() {
        final value = json['environment'];
        if (value is! int) {
          throw FormatException('UpstreamSupplier.environment is required');
        }
        return value;
      })(),
      healthStatus: (() {
        final value = json['healthStatus'];
        if (value is! int) {
          throw FormatException('UpstreamSupplier.healthStatus is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplier.id is required');
        }
        return value;
      })(),
      modelBlacklist: (() {
        final list = _sdkworkAsList(json['modelBlacklist']);
        if (list == null) {
          throw FormatException('UpstreamSupplier.modelBlacklist is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamSupplierModelListEntry.fromJson(map);
      })())
            .whereType<UpstreamSupplierModelListEntry>()
            .toList();
      })(),
      modelWhitelist: (() {
        final list = _sdkworkAsList(json['modelWhitelist']);
        if (list == null) {
          throw FormatException('UpstreamSupplier.modelWhitelist is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamSupplierModelListEntry.fromJson(map);
      })())
            .whereType<UpstreamSupplierModelListEntry>()
            .toList();
      })(),
      protocolCode: (() {
        final value = json['protocolCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplier.protocolCode is required');
        }
        return value;
      })(),
      protocols: (() {
        final list = _sdkworkAsList(json['protocols']);
        if (list == null) {
          throw FormatException('UpstreamSupplier.protocols is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : LlmProtocolConfig.fromJson(map);
      })())
            .whereType<LlmProtocolConfig>()
            .toList();
      })(),
      regionCode: (() {
        if (!json.containsKey('regionCode')) {
          throw FormatException('UpstreamSupplier.regionCode is required');
        }
        final _sdkworkRequiredValue = json['regionCode'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplier.regionCode is required');
        }
        return value;
      })();
      })(),
      sortOrder: (() {
        final value = json['sortOrder'];
        if (value is! int) {
          throw FormatException('UpstreamSupplier.sortOrder is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status'];
        if (value is! int) {
          throw FormatException('UpstreamSupplier.status is required');
        }
        return value;
      })(),
      supplierCode: (() {
        final value = json['supplierCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplier.supplierCode is required');
        }
        return value;
      })(),
      supplierName: (() {
        final value = json['supplierName']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplier.supplierName is required');
        }
        return value;
      })(),
      supplierType: (() {
        final value = json['supplierType']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplier.supplierType is required');
        }
        return value;
      })(),
      updatedAt: (() {
        final value = json['updatedAt']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplier.updatedAt is required');
        }
        return value;
      })(),
      uuid: (() {
        final value = json['uuid']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplier.uuid is required');
        }
        return value;
      })(),
      version: (() {
        final value = json['version']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplier.version is required');
        }
        return value;
      })(),
      websiteUrl: (() {
        if (!json.containsKey('websiteUrl')) {
          throw FormatException('UpstreamSupplier.websiteUrl is required');
        }
        final _sdkworkRequiredValue = json['websiteUrl'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplier.websiteUrl is required');
        }
        return value;
      })();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'adapterCode': adapterCode,
      'balanceAmount': balanceAmount,
      'balanceCurrency': balanceCurrency,
      'balanceUpdatedAt': balanceUpdatedAt,
      'defaultBaseUrl': defaultBaseUrl,
      'defaultVendorCode': defaultVendorCode,
      'description': description,
      'displayName': displayName,
      'docsUrl': docsUrl,
      'environment': environment,
      'healthStatus': healthStatus,
      'id': id,
      'modelBlacklist': modelBlacklist.map((item) => item.toJson()).toList(),
      'modelWhitelist': modelWhitelist.map((item) => item.toJson()).toList(),
      'protocolCode': protocolCode,
      'protocols': protocols.map((item) => item.toJson()).toList(),
      'regionCode': regionCode,
      'sortOrder': sortOrder,
      'status': status,
      'supplierCode': supplierCode,
      'supplierName': supplierName,
      'supplierType': supplierType,
      'updatedAt': updatedAt,
      'uuid': uuid,
      'version': version,
      'websiteUrl': websiteUrl,
    };
  }
}

class UpstreamSupplierAuthMethod {
  final String authMethodCode;
  final String authMethodName;
  final String authType;
  final Map<String, dynamic> configSchema;
  final String id;
  final int priority;
  final Map<String, dynamic> runtimeAuthConfig;
  final int status;

  UpstreamSupplierAuthMethod({
    required this.authMethodCode,
    required this.authMethodName,
    required this.authType,
    required this.configSchema,
    required this.id,
    required this.priority,
    required this.runtimeAuthConfig,
    required this.status
  });

  factory UpstreamSupplierAuthMethod.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierAuthMethod(
      authMethodCode: (() {
        final value = json['authMethodCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierAuthMethod.authMethodCode is required');
        }
        return value;
      })(),
      authMethodName: (() {
        final value = json['authMethodName']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierAuthMethod.authMethodName is required');
        }
        return value;
      })(),
      authType: (() {
        final value = json['authType']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierAuthMethod.authType is required');
        }
        return value;
      })(),
      configSchema: (() {
        final map = _sdkworkAsMap(json['configSchema']);
        if (map == null) {
          throw FormatException('UpstreamSupplierAuthMethod.configSchema is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierAuthMethod.id is required');
        }
        return value;
      })(),
      priority: (() {
        final value = json['priority'];
        if (value is! int) {
          throw FormatException('UpstreamSupplierAuthMethod.priority is required');
        }
        return value;
      })(),
      runtimeAuthConfig: (() {
        final map = _sdkworkAsMap(json['runtimeAuthConfig']);
        if (map == null) {
          throw FormatException('UpstreamSupplierAuthMethod.runtimeAuthConfig is required');
        }
        return map;
      })(),
      status: (() {
        final value = json['status'];
        if (value is! int) {
          throw FormatException('UpstreamSupplierAuthMethod.status is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'authMethodCode': authMethodCode,
      'authMethodName': authMethodName,
      'authType': authType,
      'configSchema': configSchema.map((key, item) => MapEntry(key, item)),
      'id': id,
      'priority': priority,
      'runtimeAuthConfig': runtimeAuthConfig,
      'status': status,
    };
  }
}

class UpstreamSupplierAuthMethodCollection {
  final String id;
  final List<UpstreamSupplierAuthMethod> items;

  UpstreamSupplierAuthMethodCollection({
    required this.id,
    required this.items
  });

  factory UpstreamSupplierAuthMethodCollection.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierAuthMethodCollection(
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierAuthMethodCollection.id is required');
        }
        return value;
      })(),
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('UpstreamSupplierAuthMethodCollection.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamSupplierAuthMethod.fromJson(map);
      })())
            .whereType<UpstreamSupplierAuthMethod>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'id': id,
      'items': items.map((item) => item.toJson()).toList(),
    };
  }
}

class UpstreamSupplierAuthMethodCollectionResponse {
  final UpstreamSupplierAuthMethodCollection item;

  UpstreamSupplierAuthMethodCollectionResponse({
    required this.item
  });

  factory UpstreamSupplierAuthMethodCollectionResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierAuthMethodCollectionResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('UpstreamSupplierAuthMethodCollectionResponse.item is required');
        }
        return UpstreamSupplierAuthMethodCollection.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class UpstreamSupplierAuthMethodInput {
  final String authMethodCode;
  final String authMethodName;
  final String authType;
  final Map<String, dynamic> configSchema;
  final int? priority;
  final Map<String, dynamic> runtimeAuthConfig;
  final int? status;

  UpstreamSupplierAuthMethodInput({
    required this.authMethodCode,
    required this.authMethodName,
    required this.authType,
    required this.configSchema,
    this.priority,
    required this.runtimeAuthConfig,
    this.status
  });

  factory UpstreamSupplierAuthMethodInput.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierAuthMethodInput(
      authMethodCode: (() {
        final value = json['authMethodCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierAuthMethodInput.authMethodCode is required');
        }
        return value;
      })(),
      authMethodName: (() {
        final value = json['authMethodName']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierAuthMethodInput.authMethodName is required');
        }
        return value;
      })(),
      authType: (() {
        final value = json['authType']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierAuthMethodInput.authType is required');
        }
        return value;
      })(),
      configSchema: (() {
        final map = _sdkworkAsMap(json['configSchema']);
        if (map == null) {
          throw FormatException('UpstreamSupplierAuthMethodInput.configSchema is required');
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      priority: json['priority'] is int ? json['priority'] : null,
      runtimeAuthConfig: (() {
        final map = _sdkworkAsMap(json['runtimeAuthConfig']);
        if (map == null) {
          throw FormatException('UpstreamSupplierAuthMethodInput.runtimeAuthConfig is required');
        }
        return map;
      })(),
      status: json['status'] is int ? json['status'] : null
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'authMethodCode': authMethodCode,
      'authMethodName': authMethodName,
      'authType': authType,
      'configSchema': configSchema.map((key, item) => MapEntry(key, item)),
      'priority': priority,
      'runtimeAuthConfig': runtimeAuthConfig,
      'status': status,
    };
  }
}

class UpstreamSupplierAuthMethodListResponse {
  final List<UpstreamSupplierAuthMethod> items;
  final PageInfo pageInfo;

  UpstreamSupplierAuthMethodListResponse({
    required this.items,
    required this.pageInfo
  });

  factory UpstreamSupplierAuthMethodListResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierAuthMethodListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('UpstreamSupplierAuthMethodListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamSupplierAuthMethod.fromJson(map);
      })())
            .whereType<UpstreamSupplierAuthMethod>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('UpstreamSupplierAuthMethodListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class UpstreamSupplierEndpoint {
  final String baseUrl;
  final String endpointCode;
  final String endpointName;
  final int environment;
  final int healthStatus;
  final String id;
  final int priority;
  final String? protocolCode;
  final String? regionCode;
  final int routingWeight;
  final int status;
  final int? timeoutMs;
  final List<String> vendorCodes;

  UpstreamSupplierEndpoint({
    required this.baseUrl,
    required this.endpointCode,
    required this.endpointName,
    required this.environment,
    required this.healthStatus,
    required this.id,
    required this.priority,
    required this.protocolCode,
    required this.regionCode,
    required this.routingWeight,
    required this.status,
    required this.timeoutMs,
    required this.vendorCodes
  });

  factory UpstreamSupplierEndpoint.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierEndpoint(
      baseUrl: (() {
        final value = json['baseUrl']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierEndpoint.baseUrl is required');
        }
        return value;
      })(),
      endpointCode: (() {
        final value = json['endpointCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierEndpoint.endpointCode is required');
        }
        return value;
      })(),
      endpointName: (() {
        final value = json['endpointName']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierEndpoint.endpointName is required');
        }
        return value;
      })(),
      environment: (() {
        final value = json['environment'];
        if (value is! int) {
          throw FormatException('UpstreamSupplierEndpoint.environment is required');
        }
        return value;
      })(),
      healthStatus: (() {
        final value = json['healthStatus'];
        if (value is! int) {
          throw FormatException('UpstreamSupplierEndpoint.healthStatus is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierEndpoint.id is required');
        }
        return value;
      })(),
      priority: (() {
        final value = json['priority'];
        if (value is! int) {
          throw FormatException('UpstreamSupplierEndpoint.priority is required');
        }
        return value;
      })(),
      protocolCode: (() {
        if (!json.containsKey('protocolCode')) {
          throw FormatException('UpstreamSupplierEndpoint.protocolCode is required');
        }
        final _sdkworkRequiredValue = json['protocolCode'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierEndpoint.protocolCode is required');
        }
        return value;
      })();
      })(),
      regionCode: (() {
        if (!json.containsKey('regionCode')) {
          throw FormatException('UpstreamSupplierEndpoint.regionCode is required');
        }
        final _sdkworkRequiredValue = json['regionCode'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierEndpoint.regionCode is required');
        }
        return value;
      })();
      })(),
      routingWeight: (() {
        final value = json['routingWeight'];
        if (value is! int) {
          throw FormatException('UpstreamSupplierEndpoint.routingWeight is required');
        }
        return value;
      })(),
      status: (() {
        final value = json['status'];
        if (value is! int) {
          throw FormatException('UpstreamSupplierEndpoint.status is required');
        }
        return value;
      })(),
      timeoutMs: (() {
        if (!json.containsKey('timeoutMs')) {
          throw FormatException('UpstreamSupplierEndpoint.timeoutMs is required');
        }
        final _sdkworkRequiredValue = json['timeoutMs'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue;
        if (value is! int) {
          throw FormatException('UpstreamSupplierEndpoint.timeoutMs is required');
        }
        return value;
      })();
      })(),
      vendorCodes: (() {
        final list = _sdkworkAsList(json['vendorCodes']);
        if (list == null) {
          throw FormatException('UpstreamSupplierEndpoint.vendorCodes is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'baseUrl': baseUrl,
      'endpointCode': endpointCode,
      'endpointName': endpointName,
      'environment': environment,
      'healthStatus': healthStatus,
      'id': id,
      'priority': priority,
      'protocolCode': protocolCode,
      'regionCode': regionCode,
      'routingWeight': routingWeight,
      'status': status,
      'timeoutMs': timeoutMs,
      'vendorCodes': vendorCodes.map((item) => item).toList(),
    };
  }
}

class UpstreamSupplierEndpointCollection {
  final String id;
  final List<UpstreamSupplierEndpoint> items;

  UpstreamSupplierEndpointCollection({
    required this.id,
    required this.items
  });

  factory UpstreamSupplierEndpointCollection.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierEndpointCollection(
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierEndpointCollection.id is required');
        }
        return value;
      })(),
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('UpstreamSupplierEndpointCollection.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamSupplierEndpoint.fromJson(map);
      })())
            .whereType<UpstreamSupplierEndpoint>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'id': id,
      'items': items.map((item) => item.toJson()).toList(),
    };
  }
}

class UpstreamSupplierEndpointCollectionResponse {
  final UpstreamSupplierEndpointCollection item;

  UpstreamSupplierEndpointCollectionResponse({
    required this.item
  });

  factory UpstreamSupplierEndpointCollectionResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierEndpointCollectionResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('UpstreamSupplierEndpointCollectionResponse.item is required');
        }
        return UpstreamSupplierEndpointCollection.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class UpstreamSupplierEndpointInput {
  final String baseUrl;
  final String endpointCode;
  final String endpointName;
  final int? environment;
  final int? priority;
  final String? protocolCode;
  final String? regionCode;
  final int? routingWeight;
  final int? status;
  final int? timeoutMs;
  final List<String> vendorCodes;

  UpstreamSupplierEndpointInput({
    required this.baseUrl,
    required this.endpointCode,
    required this.endpointName,
    this.environment,
    this.priority,
    this.protocolCode,
    this.regionCode,
    this.routingWeight,
    this.status,
    this.timeoutMs,
    required this.vendorCodes
  });

  factory UpstreamSupplierEndpointInput.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierEndpointInput(
      baseUrl: (() {
        final value = json['baseUrl']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierEndpointInput.baseUrl is required');
        }
        return value;
      })(),
      endpointCode: (() {
        final value = json['endpointCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierEndpointInput.endpointCode is required');
        }
        return value;
      })(),
      endpointName: (() {
        final value = json['endpointName']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierEndpointInput.endpointName is required');
        }
        return value;
      })(),
      environment: json['environment'] is int ? json['environment'] : null,
      priority: json['priority'] is int ? json['priority'] : null,
      protocolCode: json['protocolCode']?.toString(),
      regionCode: json['regionCode']?.toString(),
      routingWeight: json['routingWeight'] is int ? json['routingWeight'] : null,
      status: json['status'] is int ? json['status'] : null,
      timeoutMs: json['timeoutMs'] is int ? json['timeoutMs'] : null,
      vendorCodes: (() {
        final list = _sdkworkAsList(json['vendorCodes']);
        if (list == null) {
          throw FormatException('UpstreamSupplierEndpointInput.vendorCodes is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'baseUrl': baseUrl,
      'endpointCode': endpointCode,
      'endpointName': endpointName,
      'environment': environment,
      'priority': priority,
      'protocolCode': protocolCode,
      'regionCode': regionCode,
      'routingWeight': routingWeight,
      'status': status,
      'timeoutMs': timeoutMs,
      'vendorCodes': vendorCodes.map((item) => item).toList(),
    };
  }
}

class UpstreamSupplierEndpointListResponse {
  final List<UpstreamSupplierEndpoint> items;
  final PageInfo pageInfo;

  UpstreamSupplierEndpointListResponse({
    required this.items,
    required this.pageInfo
  });

  factory UpstreamSupplierEndpointListResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierEndpointListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('UpstreamSupplierEndpointListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamSupplierEndpoint.fromJson(map);
      })())
            .whereType<UpstreamSupplierEndpoint>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('UpstreamSupplierEndpointListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class UpstreamSupplierInitialization {
  final int created;
  final int skipped;
  final int total;
  final int updated;

  UpstreamSupplierInitialization({
    required this.created,
    required this.skipped,
    required this.total,
    required this.updated
  });

  factory UpstreamSupplierInitialization.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierInitialization(
      created: (() {
        final value = json['created'];
        if (value is! int) {
          throw FormatException('UpstreamSupplierInitialization.created is required');
        }
        return value;
      })(),
      skipped: (() {
        final value = json['skipped'];
        if (value is! int) {
          throw FormatException('UpstreamSupplierInitialization.skipped is required');
        }
        return value;
      })(),
      total: (() {
        final value = json['total'];
        if (value is! int) {
          throw FormatException('UpstreamSupplierInitialization.total is required');
        }
        return value;
      })(),
      updated: (() {
        final value = json['updated'];
        if (value is! int) {
          throw FormatException('UpstreamSupplierInitialization.updated is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'created': created,
      'skipped': skipped,
      'total': total,
      'updated': updated,
    };
  }
}

class UpstreamSupplierInitializationResponse {
  final UpstreamSupplierInitialization item;

  UpstreamSupplierInitializationResponse({
    required this.item
  });

  factory UpstreamSupplierInitializationResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierInitializationResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('UpstreamSupplierInitializationResponse.item is required');
        }
        return UpstreamSupplierInitialization.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class UpstreamSupplierItemResponse {
  final UpstreamSupplier item;

  UpstreamSupplierItemResponse({
    required this.item
  });

  factory UpstreamSupplierItemResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierItemResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('UpstreamSupplierItemResponse.item is required');
        }
        return UpstreamSupplier.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class UpstreamSupplierListResponse {
  final List<UpstreamSupplier> items;
  final PageInfo pageInfo;

  UpstreamSupplierListResponse({
    required this.items,
    required this.pageInfo
  });

  factory UpstreamSupplierListResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('UpstreamSupplierListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamSupplier.fromJson(map);
      })())
            .whereType<UpstreamSupplier>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('UpstreamSupplierListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class UpstreamSupplierModelListEntry {
  final List<String> models;
  final String vendorCode;

  UpstreamSupplierModelListEntry({
    required this.models,
    required this.vendorCode
  });

  factory UpstreamSupplierModelListEntry.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierModelListEntry(
      models: (() {
        final list = _sdkworkAsList(json['models']);
        if (list == null) {
          throw FormatException('UpstreamSupplierModelListEntry.models is required');
        }
        return list
            .map((item) => item?.toString())
            .whereType<String>()
            .toList();
      })(),
      vendorCode: (() {
        final value = json['vendorCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierModelListEntry.vendorCode is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'models': models.map((item) => item).toList(),
      'vendorCode': vendorCode,
    };
  }
}

class UpstreamSupplierRechargeOrderItemResponse {
  final UpstreamRechargeOrder item;

  UpstreamSupplierRechargeOrderItemResponse({
    required this.item
  });

  factory UpstreamSupplierRechargeOrderItemResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierRechargeOrderItemResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('UpstreamSupplierRechargeOrderItemResponse.item is required');
        }
        return UpstreamRechargeOrder.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class UpstreamSupplierRechargeOrderResponse {
  final UpstreamRechargeOrder item;

  UpstreamSupplierRechargeOrderResponse({
    required this.item
  });

  factory UpstreamSupplierRechargeOrderResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierRechargeOrderResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('UpstreamSupplierRechargeOrderResponse.item is required');
        }
        return UpstreamRechargeOrder.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class UpstreamSupplierRechargeOverview {
  final String? accountCode;
  final String? accountId;
  final String agreement;
  final UpstreamRechargeBalance balance;
  final String currencyCode;
  final bool customAmountSupported;
  final String id;
  final String? maxAmount;
  final String? minAmount;
  final List<UpstreamRechargeOption> options;
  final String pointsUnit;
  final String refreshedAt;
  final String supplierId;
  final String supplierName;
  final String supplierType;

  UpstreamSupplierRechargeOverview({
    required this.accountCode,
    required this.accountId,
    required this.agreement,
    required this.balance,
    required this.currencyCode,
    required this.customAmountSupported,
    required this.id,
    required this.maxAmount,
    required this.minAmount,
    required this.options,
    required this.pointsUnit,
    required this.refreshedAt,
    required this.supplierId,
    required this.supplierName,
    required this.supplierType
  });

  factory UpstreamSupplierRechargeOverview.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierRechargeOverview(
      accountCode: (() {
        if (!json.containsKey('accountCode')) {
          throw FormatException('UpstreamSupplierRechargeOverview.accountCode is required');
        }
        final _sdkworkRequiredValue = json['accountCode'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierRechargeOverview.accountCode is required');
        }
        return value;
      })();
      })(),
      accountId: (() {
        if (!json.containsKey('accountId')) {
          throw FormatException('UpstreamSupplierRechargeOverview.accountId is required');
        }
        final _sdkworkRequiredValue = json['accountId'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierRechargeOverview.accountId is required');
        }
        return value;
      })();
      })(),
      agreement: (() {
        final value = json['agreement']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierRechargeOverview.agreement is required');
        }
        return value;
      })(),
      balance: (() {
        final map = _sdkworkAsMap(json['balance']);
        if (map == null) {
          throw FormatException('UpstreamSupplierRechargeOverview.balance is required');
        }
        return UpstreamRechargeBalance.fromJson(map);
      })(),
      currencyCode: (() {
        final value = json['currencyCode']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierRechargeOverview.currencyCode is required');
        }
        return value;
      })(),
      customAmountSupported: (() {
        final value = json['customAmountSupported'];
        if (value is! bool) {
          throw FormatException('UpstreamSupplierRechargeOverview.customAmountSupported is required');
        }
        return value;
      })(),
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierRechargeOverview.id is required');
        }
        return value;
      })(),
      maxAmount: (() {
        if (!json.containsKey('maxAmount')) {
          throw FormatException('UpstreamSupplierRechargeOverview.maxAmount is required');
        }
        final _sdkworkRequiredValue = json['maxAmount'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierRechargeOverview.maxAmount is required');
        }
        return value;
      })();
      })(),
      minAmount: (() {
        if (!json.containsKey('minAmount')) {
          throw FormatException('UpstreamSupplierRechargeOverview.minAmount is required');
        }
        final _sdkworkRequiredValue = json['minAmount'];
        if (_sdkworkRequiredValue == null) {
          return null;
        }
        return (() {
        final value = _sdkworkRequiredValue?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierRechargeOverview.minAmount is required');
        }
        return value;
      })();
      })(),
      options: (() {
        final list = _sdkworkAsList(json['options']);
        if (list == null) {
          throw FormatException('UpstreamSupplierRechargeOverview.options is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamRechargeOption.fromJson(map);
      })())
            .whereType<UpstreamRechargeOption>()
            .toList();
      })(),
      pointsUnit: (() {
        final value = json['pointsUnit']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierRechargeOverview.pointsUnit is required');
        }
        return value;
      })(),
      refreshedAt: (() {
        final value = json['refreshedAt']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierRechargeOverview.refreshedAt is required');
        }
        return value;
      })(),
      supplierId: (() {
        final value = json['supplierId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierRechargeOverview.supplierId is required');
        }
        return value;
      })(),
      supplierName: (() {
        final value = json['supplierName']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierRechargeOverview.supplierName is required');
        }
        return value;
      })(),
      supplierType: (() {
        final value = json['supplierType']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierRechargeOverview.supplierType is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'accountCode': accountCode,
      'accountId': accountId,
      'agreement': agreement,
      'balance': balance.toJson(),
      'currencyCode': currencyCode,
      'customAmountSupported': customAmountSupported,
      'id': id,
      'maxAmount': maxAmount,
      'minAmount': minAmount,
      'options': options.map((item) => item.toJson()).toList(),
      'pointsUnit': pointsUnit,
      'refreshedAt': refreshedAt,
      'supplierId': supplierId,
      'supplierName': supplierName,
      'supplierType': supplierType,
    };
  }
}

class UpstreamSupplierRechargeOverviewResponse {
  final UpstreamSupplierRechargeOverview item;

  UpstreamSupplierRechargeOverviewResponse({
    required this.item
  });

  factory UpstreamSupplierRechargeOverviewResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierRechargeOverviewResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('UpstreamSupplierRechargeOverviewResponse.item is required');
        }
        return UpstreamSupplierRechargeOverview.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class UpstreamSupplierResourceCollection {
  final String id;
  final List<UpstreamResourceEntitlement> items;

  UpstreamSupplierResourceCollection({
    required this.id,
    required this.items
  });

  factory UpstreamSupplierResourceCollection.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierResourceCollection(
      id: (() {
        final value = json['id']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSupplierResourceCollection.id is required');
        }
        return value;
      })(),
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('UpstreamSupplierResourceCollection.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamResourceEntitlement.fromJson(map);
      })())
            .whereType<UpstreamResourceEntitlement>()
            .toList();
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'id': id,
      'items': items.map((item) => item.toJson()).toList(),
    };
  }
}

class UpstreamSupplierResourceCollectionResponse {
  final UpstreamSupplierResourceCollection item;

  UpstreamSupplierResourceCollectionResponse({
    required this.item
  });

  factory UpstreamSupplierResourceCollectionResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierResourceCollectionResponse(
      item: (() {
        final map = _sdkworkAsMap(json['item']);
        if (map == null) {
          throw FormatException('UpstreamSupplierResourceCollectionResponse.item is required');
        }
        return UpstreamSupplierResourceCollection.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'item': item.toJson(),
    };
  }
}

class UpstreamSupplierResourceListResponse {
  final List<UpstreamResourceEntitlement> items;
  final PageInfo pageInfo;

  UpstreamSupplierResourceListResponse({
    required this.items,
    required this.pageInfo
  });

  factory UpstreamSupplierResourceListResponse.fromJson(Map<String, dynamic> json) {
    return UpstreamSupplierResourceListResponse(
      items: (() {
        final list = _sdkworkAsList(json['items']);
        if (list == null) {
          throw FormatException('UpstreamSupplierResourceListResponse.items is required');
        }
        return list
            .map((item) => (() {
        final map = _sdkworkAsMap(item);
        return map == null ? null : UpstreamResourceEntitlement.fromJson(map);
      })())
            .whereType<UpstreamResourceEntitlement>()
            .toList();
      })(),
      pageInfo: (() {
        final map = _sdkworkAsMap(json['pageInfo']);
        if (map == null) {
          throw FormatException('UpstreamSupplierResourceListResponse.pageInfo is required');
        }
        return PageInfo.fromJson(map);
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'items': items.map((item) => item.toJson()).toList(),
      'pageInfo': pageInfo.toJson(),
    };
  }
}

class UpstreamSuppliersAuthMethodsListResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamSuppliersAuthMethodsListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamSuppliersAuthMethodsListResult.fromJson(Map<String, dynamic> json) {
    return UpstreamSuppliersAuthMethodsListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamSuppliersAuthMethodsListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSuppliersAuthMethodsListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamSuppliersAuthMethodsUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamSuppliersAuthMethodsUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamSuppliersAuthMethodsUpdateResult.fromJson(Map<String, dynamic> json) {
    return UpstreamSuppliersAuthMethodsUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamSuppliersAuthMethodsUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSuppliersAuthMethodsUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamSuppliersCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamSuppliersCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamSuppliersCreateResult.fromJson(Map<String, dynamic> json) {
    return UpstreamSuppliersCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamSuppliersCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSuppliersCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamSuppliersEndpointsListResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamSuppliersEndpointsListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamSuppliersEndpointsListResult.fromJson(Map<String, dynamic> json) {
    return UpstreamSuppliersEndpointsListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamSuppliersEndpointsListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSuppliersEndpointsListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamSuppliersEndpointsUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamSuppliersEndpointsUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamSuppliersEndpointsUpdateResult.fromJson(Map<String, dynamic> json) {
    return UpstreamSuppliersEndpointsUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamSuppliersEndpointsUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSuppliersEndpointsUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamSuppliersInitializeResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamSuppliersInitializeResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamSuppliersInitializeResult.fromJson(Map<String, dynamic> json) {
    return UpstreamSuppliersInitializeResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamSuppliersInitializeResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSuppliersInitializeResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamSuppliersListResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamSuppliersListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamSuppliersListResult.fromJson(Map<String, dynamic> json) {
    return UpstreamSuppliersListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamSuppliersListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSuppliersListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamSuppliersRechargeOrdersCreateResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamSuppliersRechargeOrdersCreateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamSuppliersRechargeOrdersCreateResult.fromJson(Map<String, dynamic> json) {
    return UpstreamSuppliersRechargeOrdersCreateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamSuppliersRechargeOrdersCreateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSuppliersRechargeOrdersCreateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamSuppliersRechargeOrdersRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamSuppliersRechargeOrdersRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamSuppliersRechargeOrdersRetrieveResult.fromJson(Map<String, dynamic> json) {
    return UpstreamSuppliersRechargeOrdersRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamSuppliersRechargeOrdersRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSuppliersRechargeOrdersRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamSuppliersRechargeRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamSuppliersRechargeRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamSuppliersRechargeRetrieveResult.fromJson(Map<String, dynamic> json) {
    return UpstreamSuppliersRechargeRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamSuppliersRechargeRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSuppliersRechargeRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamSuppliersResourcesListResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamSuppliersResourcesListResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamSuppliersResourcesListResult.fromJson(Map<String, dynamic> json) {
    return UpstreamSuppliersResourcesListResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamSuppliersResourcesListResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSuppliersResourcesListResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamSuppliersResourcesUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamSuppliersResourcesUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamSuppliersResourcesUpdateResult.fromJson(Map<String, dynamic> json) {
    return UpstreamSuppliersResourcesUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamSuppliersResourcesUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSuppliersResourcesUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamSuppliersRetrieveResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamSuppliersRetrieveResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamSuppliersRetrieveResult.fromJson(Map<String, dynamic> json) {
    return UpstreamSuppliersRetrieveResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamSuppliersRetrieveResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSuppliersRetrieveResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UpstreamSuppliersUpdateResult {
  final int code;
  final dynamic data;
  final String traceId;

  UpstreamSuppliersUpdateResult({
    required this.code,
    required this.data,
    required this.traceId
  });

  factory UpstreamSuppliersUpdateResult.fromJson(Map<String, dynamic> json) {
    return UpstreamSuppliersUpdateResult(
      code: (() {
        final value = json['code'];
        if (value is! int) {
          throw FormatException('UpstreamSuppliersUpdateResult.code is required');
        }
        return value;
      })(),
      data: json['data'],
      traceId: (() {
        final value = json['traceId']?.toString();
        if (value == null) {
          throw FormatException('UpstreamSuppliersUpdateResult.traceId is required');
        }
        return value;
      })()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'code': code,
      'data': data,
      'traceId': traceId,
    };
  }
}

class UsageAttributionView {
  final String? applicationId;
  final String? authorizationOrganizationId;
  final String? authorizationOrganizationNameSnapshot;
  final String? billingOrganizationId;
  final String? billingOrganizationNameSnapshot;
  final String? billingWalletId;
  final String? commerceOrderId;
  final String? commercePaymentId;
  final String? commerceSubscriptionId;
  final String? enterpriseOrderId;
  final String? enterpriseOrderNo;
  final String? membershipSeatAssignmentId;
  final String? membershipSeatNo;
  final String? membershipSubscriptionId;
  final String? membershipSubscriptionStatus;
  final String? reasonCode;
  final String? resolvedAtEpochMillis;
  final String? seatAllocationMethod;
  final String? seatAssignedAtEpochMillis;
  final String? seatId;
  final String? seatNameSnapshot;
  final String? seatPolicyId;
  final String seatStatus;
  final Map<String, dynamic>? snapshot;
  final String status;
  final String? tenantId;
  final String? userId;
  final String? userNameSnapshot;

  UsageAttributionView({
    this.applicationId,
    this.authorizationOrganizationId,
    this.authorizationOrganizationNameSnapshot,
    this.billingOrganizationId,
    this.billingOrganizationNameSnapshot,
    this.billingWalletId,
    this.commerceOrderId,
    this.commercePaymentId,
    this.commerceSubscriptionId,
    this.enterpriseOrderId,
    this.enterpriseOrderNo,
    this.membershipSeatAssignmentId,
    this.membershipSeatNo,
    this.membershipSubscriptionId,
    this.membershipSubscriptionStatus,
    this.reasonCode,
    this.resolvedAtEpochMillis,
    this.seatAllocationMethod,
    this.seatAssignedAtEpochMillis,
    this.seatId,
    this.seatNameSnapshot,
    this.seatPolicyId,
    required this.seatStatus,
    this.snapshot,
    required this.status,
    this.tenantId,
    this.userId,
    this.userNameSnapshot
  });

  factory UsageAttributionView.fromJson(Map<String, dynamic> json) {
    return UsageAttributionView(
      applicationId: json['applicationId']?.toString(),
      authorizationOrganizationId: json['authorizationOrganizationId']?.toString(),
      authorizationOrganizationNameSnapshot: json['authorizationOrganizationNameSnapshot']?.toString(),
      billingOrganizationId: json['billingOrganizationId']?.toString(),
      billingOrganizationNameSnapshot: json['billingOrganizationNameSnapshot']?.toString(),
      billingWalletId: json['billingWalletId']?.toString(),
      commerceOrderId: json['commerceOrderId']?.toString(),
      commercePaymentId: json['commercePaymentId']?.toString(),
      commerceSubscriptionId: json['commerceSubscriptionId']?.toString(),
      enterpriseOrderId: json['enterpriseOrderId']?.toString(),
      enterpriseOrderNo: json['enterpriseOrderNo']?.toString(),
      membershipSeatAssignmentId: json['membershipSeatAssignmentId']?.toString(),
      membershipSeatNo: json['membershipSeatNo']?.toString(),
      membershipSubscriptionId: json['membershipSubscriptionId']?.toString(),
      membershipSubscriptionStatus: json['membershipSubscriptionStatus']?.toString(),
      reasonCode: json['reasonCode']?.toString(),
      resolvedAtEpochMillis: json['resolvedAtEpochMillis']?.toString(),
      seatAllocationMethod: json['seatAllocationMethod']?.toString(),
      seatAssignedAtEpochMillis: json['seatAssignedAtEpochMillis']?.toString(),
      seatId: json['seatId']?.toString(),
      seatNameSnapshot: json['seatNameSnapshot']?.toString(),
      seatPolicyId: json['seatPolicyId']?.toString(),
      seatStatus: (() {
        final value = json['seatStatus']?.toString();
        if (value == null) {
          throw FormatException('UsageAttributionView.seatStatus is required');
        }
        return value;
      })(),
      snapshot: (() {
        final map = _sdkworkAsMap(json['snapshot']);
        if (map == null) {
          return null;
        }
        final result = <String, String>{};
        map.forEach((key, item) {
          final deserialized = item?.toString();
          if (deserialized is String) {
            result[key] = deserialized;
          }
        });
        return result;
      })(),
      status: (() {
        final value = json['status']?.toString();
        if (value == null) {
          throw FormatException('UsageAttributionView.status is required');
        }
        return value;
      })(),
      tenantId: json['tenantId']?.toString(),
      userId: json['userId']?.toString(),
      userNameSnapshot: json['userNameSnapshot']?.toString()
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'applicationId': applicationId,
      'authorizationOrganizationId': authorizationOrganizationId,
      'authorizationOrganizationNameSnapshot': authorizationOrganizationNameSnapshot,
      'billingOrganizationId': billingOrganizationId,
      'billingOrganizationNameSnapshot': billingOrganizationNameSnapshot,
      'billingWalletId': billingWalletId,
      'commerceOrderId': commerceOrderId,
      'commercePaymentId': commercePaymentId,
      'commerceSubscriptionId': commerceSubscriptionId,
      'enterpriseOrderId': enterpriseOrderId,
      'enterpriseOrderNo': enterpriseOrderNo,
      'membershipSeatAssignmentId': membershipSeatAssignmentId,
      'membershipSeatNo': membershipSeatNo,
      'membershipSubscriptionId': membershipSubscriptionId,
      'membershipSubscriptionStatus': membershipSubscriptionStatus,
      'reasonCode': reasonCode,
      'resolvedAtEpochMillis': resolvedAtEpochMillis,
      'seatAllocationMethod': seatAllocationMethod,
      'seatAssignedAtEpochMillis': seatAssignedAtEpochMillis,
      'seatId': seatId,
      'seatNameSnapshot': seatNameSnapshot,
      'seatPolicyId': seatPolicyId,
      'seatStatus': seatStatus,
      'snapshot': snapshot?.map((key, item) => MapEntry(key, item)),
      'status': status,
      'tenantId': tenantId,
      'userId': userId,
      'userNameSnapshot': userNameSnapshot,
    };
  }
}

class VerifyUpstreamAccountRequest {
  final String? credentialId;
  final String? endpointId;
  final int? timeoutMs;

  VerifyUpstreamAccountRequest({
    this.credentialId,
    this.endpointId,
    this.timeoutMs
  });

  factory VerifyUpstreamAccountRequest.fromJson(Map<String, dynamic> json) {
    return VerifyUpstreamAccountRequest(
      credentialId: json['credentialId']?.toString(),
      endpointId: json['endpointId']?.toString(),
      timeoutMs: json['timeoutMs'] is int ? json['timeoutMs'] : null
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'credentialId': credentialId,
      'endpointId': endpointId,
      'timeoutMs': timeoutMs,
    };
  }
}
