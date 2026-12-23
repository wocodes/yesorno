import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

const String kAppUrl = 'https://3viago.com/';
const List<String> kAppHosts = ['3viago.com', 'yesorno.chillon.top'];
const String kGoogleWebClientId =
    '42749724266-mk9ko41eesf20ussp8kdupfbsikf6jr4.apps.googleusercontent.com';

const Color kBgAurora = Color(0xFF09061A);
const Color kGold = Color(0xFFFFC832);
const Color kCoral = Color(0xFFFF7A59);
const Color kMint = Color(0xFF2EE6A6);

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setPreferredOrientations([
    DeviceOrientation.portraitUp,
    DeviceOrientation.portraitDown,
  ]);
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: kBgAurora,
      statusBarIconBrightness: Brightness.light,
      systemNavigationBarColor: kBgAurora,
      systemNavigationBarIconBrightness: Brightness.light,
    ),
  );
  runApp(const ThreeViaApp());
}

class ThreeViaApp extends StatelessWidget {
  const ThreeViaApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: '3VIA-GO',
      debugShowCheckedModeBanner: false,
      theme: ThemeData.dark().copyWith(
        scaffoldBackgroundColor: kBgAurora,
        colorScheme: const ColorScheme.dark(
          primary: kGold,
          secondary: kMint,
          surface: kBgAurora,
        ),
      ),
      home: const ThreeViaShell(),
    );
  }
}

class ThreeViaShell extends StatefulWidget {
  const ThreeViaShell({super.key});

  @override
  State<ThreeViaShell> createState() => _ThreeViaShellState();
}

class _ThreeViaShellState extends State<ThreeViaShell>
    with WidgetsBindingObserver {
  late final WebViewController _controller;
  late final GoogleSignIn _googleSignIn;

  bool _initialLoaded = false;
  bool _hasError = false;
  String _errorMessage = 'Please check your internet connection and try again.';
  DateTime? _lastBackPressed;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);

    _googleSignIn = GoogleSignIn(
      scopes: const ['email', 'profile'],
      serverClientId: kGoogleWebClientId,
    );

    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(kBgAurora)
      ..setUserAgent(
        'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 '
        '(KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 ThreeViaAndroid/1.0',
      )
      ..addJavaScriptChannel(
        'ThreeViaBridge',
        onMessageReceived: _onBridgeMessage,
      )
      ..setNavigationDelegate(
        NavigationDelegate(
          onPageStarted: (_) {
            if (_hasError && mounted) {
              setState(() => _hasError = false);
            }
          },
          onPageFinished: (_) async {
            await _controller.runJavaScript('window.isThreeViaAndroid = true;');
            if (!_initialLoaded && mounted) {
              setState(() => _initialLoaded = true);
            }
          },
          onWebResourceError: (WebResourceError error) {
            if (error.isForMainFrame == true && mounted) {
              setState(() {
                _hasError = true;
                _initialLoaded = true;
                _errorMessage = error.description.isNotEmpty
                    ? 'Unable to reach 3VIA-GO (${error.description}).'
                    : 'Please check your internet connection and try again.';
              });
            }
          },
          onNavigationRequest: (NavigationRequest request) async {
            final uri = Uri.tryParse(request.url);
            if (uri == null) return NavigationDecision.navigate;

            // External apps & deep links (WhatsApp, Mail, Tel, etc.)
            if (uri.scheme != 'http' && uri.scheme != 'https') {
              await _launchExternal(uri);
              return NavigationDecision.prevent;
            }

            // Keep 3VIA-GO (3viago.com & legacy yesorno.chillon.top) inside the WebView
            if (kAppHosts.any(
              (h) => uri.host == h || uri.host.endsWith('.$h'),
            )) {
              return NavigationDecision.navigate;
            }

            // WhatsApp web share links & other external URLs open natively
            await _launchExternal(uri);
            return NavigationDecision.prevent;
          },
        ),
      );

    // Enable smooth audio playback without extra gesture lock on Android
    final platform = _controller.platform;
    if (platform is AndroidWebViewController) {
      platform.setMediaPlaybackRequiresUserGesture(false);
    }

    _controller.loadRequest(Uri.parse(kAppUrl));
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused ||
        state == AppLifecycleState.inactive) {
      _controller.runJavaScript(
        'window.ThreeViaOnPause && window.ThreeViaOnPause();',
      );
    } else if (state == AppLifecycleState.resumed) {
      _controller.runJavaScript(
        'window.ThreeViaOnResume && window.ThreeViaOnResume();',
      );
    }
  }

  Future<void> _launchExternal(Uri uri) async {
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {
      // Ignore if no handler installed
    }
  }

  Future<void> _onBridgeMessage(JavaScriptMessage message) async {
    try {
      final dynamic decoded = jsonDecode(message.message);
      if (decoded is! Map<String, dynamic>) return;
      final action = decoded['action'] as String? ?? '';

      switch (action) {
        case 'google_sign_in':
          await _handleGoogleSignIn();
          break;
        case 'google_sign_out':
          await _googleSignIn.signOut();
          break;
        case 'share':
          final text = (decoded['text'] as String? ?? '').trim();
          final url = (decoded['url'] as String? ?? '').trim();
          final combined = [text, url].where((s) => s.isNotEmpty).join('\n');
          if (combined.isNotEmpty) {
            await Share.share(combined);
          }
          break;
        case 'share_image':
          final dataUrl = decoded['dataUrl'] as String? ?? '';
          final caption = decoded['text'] as String? ?? '';
          final filename = decoded['filename'] as String? ?? '3via-card.png';
          await _handleShareImage(dataUrl, caption, filename);
          break;
        case 'haptic':
          final kind = decoded['kind'] as String? ?? 'light';
          if (kind == 'heavy') {
            HapticFeedback.heavyImpact();
          } else if (kind == 'medium') {
            HapticFeedback.mediumImpact();
          } else {
            HapticFeedback.lightImpact();
          }
          break;
      }
    } catch (_) {
      // Ignore malformed bridge messages
    }
  }

  Future<void> _handleGoogleSignIn() async {
    try {
      final account = await _googleSignIn.signIn();
      if (account == null) {
        await _sendAuthResult({'error': 'cancelled'});
        return;
      }
      final auth = await account.authentication;
      final idToken = auth.idToken;
      if (idToken == null || idToken.isEmpty) {
        await _sendAuthResult({
          'error':
              'Could not get Google ID token. Check Android OAuth SHA-1 configuration.',
        });
        return;
      }
      await _sendAuthResult({'idToken': idToken});
    } catch (e) {
      await _sendAuthResult({'error': e.toString()});
    }
  }

  Future<void> _sendAuthResult(Map<String, dynamic> payload) async {
    final encoded = jsonEncode(payload);
    await _controller.runJavaScript(
      'window.ThreeViaNativeAuthCallback && window.ThreeViaNativeAuthCallback($encoded);',
    );
  }

  Future<void> _handleShareImage(
    String dataUrl,
    String caption,
    String filename,
  ) async {
    final commaIdx = dataUrl.indexOf(',');
    if (commaIdx == -1) return;
    final bytes = base64Decode(dataUrl.substring(commaIdx + 1));
    final dir = await getTemporaryDirectory();
    final file = File('${dir.path}/$filename');
    await file.writeAsBytes(bytes, flush: true);
    await Share.shareXFiles(
      [XFile(file.path, mimeType: 'image/png')],
      text: caption.isNotEmpty ? caption : null,
    );
  }

  Future<void> _handleBackPressed() async {
    try {
      final handled = await _controller.runJavaScriptReturningResult(
        '(window.ThreeViaHandleBack && window.ThreeViaHandleBack()) ? "1" : "0"',
      );
      if (handled.toString().replaceAll('"', '') == '1') {
        return;
      }
    } catch (_) {}

    if (await _controller.canGoBack()) {
      await _controller.goBack();
      return;
    }

    final now = DateTime.now();
    if (_lastBackPressed == null ||
        now.difference(_lastBackPressed!) > const Duration(seconds: 2)) {
      _lastBackPressed = now;
      if (mounted) {
        ScaffoldMessenger.of(context)
          ..hideCurrentSnackBar()
          ..showSnackBar(
            const SnackBar(
              content: Text('Press back again to exit 3VIA-GO'),
              duration: Duration(seconds: 2),
              behavior: SnackBarBehavior.floating,
            ),
          );
      }
      return;
    }
    SystemNavigator.pop();
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) {
          _handleBackPressed();
        }
      },
      child: Scaffold(
        backgroundColor: kBgAurora,
        body: SafeArea(
          child: Stack(
            children: [
              WebViewWidget(controller: _controller),

              // Branded Offline / Error Screen
              if (_hasError)
                Container(
                  color: kBgAurora,
                  padding: const EdgeInsets.symmetric(horizontal: 28),
                  child: Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        _buildWordmark(42),
                        const SizedBox(height: 18),
                        const Text(
                          'You appear to be offline',
                          style: TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.w800,
                            color: Colors.white,
                          ),
                          textAlign: TextAlign.center,
                        ),
                        const SizedBox(height: 8),
                        Text(
                          _errorMessage,
                          style: const TextStyle(
                            fontSize: 13,
                            color: Color(0xFFA69FC9),
                            height: 1.4,
                          ),
                          textAlign: TextAlign.center,
                        ),
                        const SizedBox(height: 24),
                        SizedBox(
                          width: double.infinity,
                          height: 52,
                          child: ElevatedButton(
                            onPressed: () {
                              setState(() {
                                _hasError = false;
                                _initialLoaded = false;
                              });
                              _controller.loadRequest(Uri.parse(kAppUrl));
                            },
                            style: ElevatedButton.styleFrom(
                              backgroundColor: kGold,
                              foregroundColor: const Color(0xFF140E2E),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(16),
                              ),
                              textStyle: const TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            child: const Text('Try Again'),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),

              // Branded Splash Overlay (zero white flash)
              if (!_initialLoaded)
                Container(
                  decoration: const BoxDecoration(
                    gradient: RadialGradient(
                      center: Alignment(0.7, -0.8),
                      radius: 1.2,
                      colors: [
                        Color(0xFF1E1348),
                        kBgAurora,
                      ],
                    ),
                  ),
                  child: Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        _buildWordmark(52),
                        const SizedBox(height: 10),
                        const Text(
                          'Think fast. Climb the ranks.',
                          style: TextStyle(
                            color: Color(0xFFA69FC9),
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        const SizedBox(height: 28),
                        const SizedBox(
                          width: 26,
                          height: 26,
                          child: CircularProgressIndicator(
                            strokeWidth: 2.8,
                            valueColor: AlwaysStoppedAnimation<Color>(kGold),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildWordmark(double size) {
    return RichText(
      text: TextSpan(
        style: TextStyle(
          fontSize: size,
          fontWeight: FontWeight.w900,
          letterSpacing: -1.5,
          color: Colors.white,
        ),
        children: [
          const TextSpan(text: '3'),
          TextSpan(
            text: 'VIA',
            style: TextStyle(
              foreground: Paint()
                ..shader = const LinearGradient(
                  colors: [kGold, kCoral],
                ).createShader(const Rect.fromLTWH(0, 0, 140, 60)),
            ),
          ),
        ],
      ),
    );
  }
}
