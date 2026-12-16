import 'package:flutter_test/flutter_test.dart';
import 'package:threevia/main.dart';

void main() {
  test('3VIA configuration constants are valid', () {
    expect(kAppUrl, startsWith('https://yesorno.chillon.top/trivia'));
    expect(kGoogleWebClientId, contains('.apps.googleusercontent.com'));
  });
}
