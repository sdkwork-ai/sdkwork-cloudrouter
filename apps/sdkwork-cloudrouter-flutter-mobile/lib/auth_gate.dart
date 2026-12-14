import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:sdkwork_cloudrouter_flutter_mobile_commons/sdkwork_cloudrouter_flutter_mobile_commons.dart';
import 'package:sdkwork_cloudrouter_flutter_mobile_core/sdkwork_cloudrouter_flutter_mobile_core.dart';
import 'package:sdkwork_cloudrouter_flutter_mobile_shell/sdkwork_cloudrouter_flutter_mobile_shell.dart';
import 'package:sdkwork_iam_flutter_mobile_auth/sdkwork_iam_flutter_mobile_auth.dart';

import 'bootstrap/auth_runtime_config.dart';
import 'bootstrap/iam_auth_data_source.dart';
import 'console/console_shell.dart';
import 'qr_scan_login_page.dart';
import 'runtime_scope.dart';

enum _AuthStage { login, register, forgotPassword, contextSelection }

class _AuthBootstrap {
  const _AuthBootstrap({required this.messages, required this.config});

  final Map<String, String> messages;
  final IamFlutterMobileAuthRuntimeConfig config;
}

/// Root auth gate.
///
/// Renders the shared IAM Flutter auth screens when signed out and the console
/// tab host when signed in. The IAM package owns copy and validation; this host
/// supplies the data source (generated IAM/CloudRouter app SDK), the runtime
/// auth policy, and the login/register/recovery/context navigation.
class CloudRouterAuthGate extends StatefulWidget {
  const CloudRouterAuthGate({super.key});

  @override
  State<CloudRouterAuthGate> createState() => _CloudRouterAuthGateState();
}

class _CloudRouterAuthGateState extends State<CloudRouterAuthGate>
    with WidgetsBindingObserver {
  late CloudRouterSession _session;
  CloudRouterIamAuthDataSource? _dataSource;
  IamFlutterMobileAuthController? _authController;
  Future<_AuthBootstrap>? _bootstrap;
  _AuthStage _stage = _AuthStage.login;
  IamFlutterMobileQrScanPayload? _pendingQrScan;
  bool _completingQrScan = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _handleDeepLink(WidgetsBinding.instance.platformDispatcher.defaultRouteName);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  Future<bool> didPushRouteInformation(RouteInformation routeInformation) async {
    final bool handled = await super.didPushRouteInformation(routeInformation);
    _handleDeepLink(routeInformation.uri.toString());
    return handled;
  }

  void _handleDeepLink(String rawRoute) {
    final IamFlutterMobileQrScanPayload? payload =
        IamFlutterMobileQrScanPayload.tryParse(rawRoute);
    if (payload == null) return;
    _pendingQrScan = payload;
    if (mounted) {
      setState(() {
        if (payload.isRegistration) {
          _stage = _AuthStage.register;
        }
      });
    }
    unawaited(_completePendingQrScan());
  }

  Future<void> _completePendingQrScan() async {
    final IamFlutterMobileQrScanPayload? payload = _pendingQrScan;
    final CloudRouterIamAuthDataSource? dataSource = _dataSource;
    if (payload == null || dataSource == null || _completingQrScan) return;
    if (!_session.authenticated &&
        (dataSource.currentSession?.accessToken ?? '').isEmpty) {
      return;
    }
    _completingQrScan = true;
    try {
      await dataSource.completeQrLogin(
        sessionKey: payload.sessionKey,
        scanToken: payload.scanToken,
        pollSecret: payload.pollSecret,
      );
      _pendingQrScan = null;
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('QR login authorized for desktop.')),
        );
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('QR login authorization failed: $error')),
        );
      }
    } finally {
      _completingQrScan = false;
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final runtime = CloudRouterRuntimeScope.of(context);
    if (_dataSource == null) {
      _session = runtime.session;
      final initialSession = runtime.session.authenticated
          ? IamFlutterMobileAuthSession(
              accessToken: runtime.session.accessToken,
              authToken: runtime.session.authToken,
              organizationId: runtime.session.organizationId,
              tenantId: runtime.session.tenantId,
              userId: runtime.session.subject,
            )
          : null;
      _dataSource = CloudRouterIamAuthDataSource(
        runtime.sdkClients,
        session: initialSession,
      );
      _authController = IamFlutterMobileAuthController(
        service: IamFlutterMobileAuthService(dataSource: _dataSource),
      );
      _bootstrap = _loadBootstrap(runtime.sdkClients);
      unawaited(_completePendingQrScan());
    }
  }

  Future<_AuthBootstrap> _loadBootstrap(CloudRouterAppSdkClients clients) async {
    final messages = await _loadAuthMessages();
    final config = await fetchCloudRouterAuthRuntimeConfig(clients);
    return _AuthBootstrap(messages: messages, config: config);
  }

  Future<Map<String, String>> _loadAuthMessages() async {
    final locale =
        WidgetsBinding.instance.platformDispatcher.locale.languageCode == 'zh'
            ? 'zh-CN'
            : 'en-US';
    final encoded = await rootBundle.loadString(
      'packages/sdkwork_iam_flutter_mobile_auth/lib/src/i18n/$locale/iam/auth/auth.arb',
    );
    final decoded = jsonDecode(encoded);
    if (decoded is! Map) return const <String, String>{};
    return <String, String>{
      for (final entry in decoded.entries)
        if (!entry.key.toString().startsWith('@'))
          entry.key.toString(): entry.value.toString(),
    };
  }

  void _handleSignedIn() {
    final session = _authController?.state.session;
    if (!mounted) return;
    setState(() {
      _stage = _AuthStage.login;
      _session = readCloudRouterSession(
        accessToken: session?.accessToken,
        authToken: session?.authToken,
        subject: session?.userId,
      );
    });
    unawaited(_completePendingQrScan());
  }

  Future<void> _openQrScanner() async {
    final CloudRouterIamAuthDataSource? dataSource = _dataSource;
    if (dataSource == null) return;
    final bool? completed = await Navigator.of(context).push<bool>(
      MaterialPageRoute<bool>(
        builder: (_) => CloudRouterQrScanLoginPage(dataSource: dataSource),
      ),
    );
    if (completed == true && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('QR login authorized for desktop.')),
      );
    }
  }

  void _handleContextSelectionRequired(
    IamLoginContextSelectionChallenge _,
  ) {
    setState(() => _stage = _AuthStage.contextSelection);
  }

  void _showLogin() {
    setState(() => _stage = _AuthStage.login);
  }

  Future<void> _signOut() async {
    await _dataSource?.signOut();
    if (!mounted) return;
    setState(() {
      _stage = _AuthStage.login;
      _session = readCloudRouterSession();
    });
  }

  @override
  Widget build(BuildContext context) {
    if (_session.authenticated) {
      return Stack(
        children: <Widget>[
          ConsoleShell(session: _session, onSignOut: _signOut),
          Positioned(
            right: 16,
            bottom: 88,
            child: SafeArea(
              child: Material(
                elevation: 4,
                color: Theme.of(context).colorScheme.primary,
                shape: const CircleBorder(),
                child: IconButton(
                  tooltip: '扫码授权登录',
                  onPressed: _openQrScanner,
                  icon: const Icon(Icons.qr_code_scanner),
                  color: Theme.of(context).colorScheme.onPrimary,
                ),
              ),
            ),
          ),
        ],
      );
    }
    final bootstrap = _bootstrap;
    if (bootstrap == null) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    return FutureBuilder<_AuthBootstrap>(
      future: bootstrap,
      builder: (context, snapshot) {
        final resolved = snapshot.data;
        if (resolved == null) {
          return const Scaffold(
            body: Center(child: CircularProgressIndicator()),
          );
        }
        if (resolved.messages.isEmpty) {
          // Missing package assets must not lock the user out: keep the compact
          // host form as a fallback while the shared screen is unavailable.
          final locale = normalizeSdkworkCloudRouterLocale(
            Localizations.localeOf(context).toLanguageTag(),
          );
          return ConsoleSignInScreen(
            copy: SdkworkCloudRouterMessages.signInCopy(locale),
            onSubmit: (account, password) async {
              await _authController?.signIn(
                username: account,
                password: password,
              );
              _handleSignedIn();
            },
          );
        }
        return _buildAuthSurface(
          messages: resolved.messages,
          config: resolved.config,
        );
      },
    );
  }

  Widget _buildAuthSurface({
    required Map<String, String> messages,
    required IamFlutterMobileAuthRuntimeConfig config,
  }) {
    switch (_stage) {
      case _AuthStage.register:
        return IamFlutterMobileAuthRegisterScreen(
          controller: _authController,
          messages: messages,
          runtimeConfig: config,
          onBackToLogin: _showLogin,
          onSignedIn: _handleSignedIn,
          onContextSelectionRequired: _handleContextSelectionRequired,
        );
      case _AuthStage.forgotPassword:
        return IamFlutterMobileAuthForgotPasswordScreen(
          controller: _authController,
          messages: messages,
          onReset: _showLogin,
        );
      case _AuthStage.contextSelection:
        return IamFlutterMobileAuthContextSelectionScreen(
          controller: _authController!,
          messages: messages,
          onSignedIn: _handleSignedIn,
        );
      case _AuthStage.login:
        return IamFlutterMobileAuthScreen(
          controller: _authController,
          messages: messages,
          runtimeConfig: config,
          onSignedIn: _handleSignedIn,
          onOpenRegister: () => setState(() => _stage = _AuthStage.register),
          onOpenForgotPassword: () =>
              setState(() => _stage = _AuthStage.forgotPassword),
          onContextSelectionRequired: _handleContextSelectionRequired,
        );
    }
  }
}
