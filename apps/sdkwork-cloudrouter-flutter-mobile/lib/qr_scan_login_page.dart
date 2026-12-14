import 'dart:async';

import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:sdkwork_iam_flutter_mobile_auth/sdkwork_iam_flutter_mobile_auth.dart';

import 'bootstrap/iam_auth_data_source.dart';

/// In-app QR scanner for scan-to-login authorization.
///
/// The app must already have an IAM session (the caller only shows the scan
/// entry after sign-in). Scanning a desktop QR calls
/// `session_completions` with this app's current session.
class CloudRouterQrScanLoginPage extends StatefulWidget {
  const CloudRouterQrScanLoginPage({required this.dataSource, super.key});

  final CloudRouterIamAuthDataSource dataSource;

  @override
  State<CloudRouterQrScanLoginPage> createState() =>
      _CloudRouterQrScanLoginPageState();
}

class _CloudRouterQrScanLoginPageState
    extends State<CloudRouterQrScanLoginPage> {
  late final MobileScannerController _scannerController;
  bool _handling = false;
  String? _message;

  @override
  void initState() {
    super.initState();
    _scannerController = MobileScannerController(
      formats: const <BarcodeFormat>[BarcodeFormat.qrCode],
    );
  }

  @override
  void dispose() {
    unawaited(_scannerController.dispose());
    super.dispose();
  }

  Future<void> _onDetect(BarcodeCapture capture) async {
    if (_handling) return;
    for (final Barcode barcode in capture.barcodes) {
      final String? rawValue = barcode.rawValue;
      if (rawValue == null || rawValue.trim().isEmpty) continue;
      final IamFlutterMobileQrScanPayload? payload =
          IamFlutterMobileQrScanPayload.tryParse(rawValue);
      if (payload == null) {
        if (mounted && _message == null) {
          setState(() => _message = '不是扫码登录二维码，请对准桌面端登录二维码。');
        }
        continue;
      }
      await _complete(payload);
      return;
    }
  }

  Future<void> _complete(IamFlutterMobileQrScanPayload payload) async {
    setState(() {
      _handling = true;
      _message = '正在确认登录…';
    });
    try {
      await widget.dataSource.completeQrLogin(
        sessionKey: payload.sessionKey,
        scanToken: payload.scanToken,
        pollSecret: payload.pollSecret,
      );
      if (mounted) {
        Navigator.of(context).pop(true);
      }
    } catch (error) {
      if (mounted) {
        setState(() {
          _handling = false;
          _message = '扫码授权失败：$error';
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        title: const Text('扫码授权登录'),
        backgroundColor: Colors.black,
        foregroundColor: Colors.white,
      ),
      body: Stack(
        fit: StackFit.expand,
        children: <Widget>[
          MobileScanner(
            controller: _scannerController,
            onDetect: _onDetect,
          ),
          if (_message != null)
            Positioned(
              left: 24,
              right: 24,
              bottom: 48,
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: Colors.black.withValues(alpha: 0.72),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Text(
                    _message!,
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: Colors.white, fontSize: 15),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
