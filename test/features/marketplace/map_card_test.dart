import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:pler_to_pler_app/features/marketplace/data/marketplace_models.dart';
import 'package:pler_to_pler_app/features/marketplace/presentation/marketplace_discovery_screen.dart';

void main() {
  testWidgets('narrow map card opens trainer without promising availability',
      (tester) async {
    var taps = 0;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: SizedBox(
          width: 160,
          height: 288,
          child: MapTrainerCard(
            trainer: MarketplaceTrainer.fromJson({
              'id': 'trainer',
              'name': 'Trainer with an unusually long name',
              'averageRating': 4.8,
              'reviewCount': 123,
            }),
            selected: true,
            onTap: () => taps++,
          ),
        ),
      ),
    ));
    expect(find.text('No open slots'), findsOneWidget);
    await tester.tap(find.text('Book Now'));
    expect(taps, 1);
    expect(tester.takeException(), isNull);
  });

  testWidgets('list Book Now opens the trainer even without a published price',
      (tester) async {
    var taps = 0;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: SizedBox(
          width: 292,
          child: MarketplaceTrainerRow(
            trainer: MarketplaceTrainer.fromJson({
              'id': 'trainer',
              'name': 'Trainer with an unusually long name',
            }),
            onTap: () => taps++,
          ),
        ),
      ),
    ));
    expect(find.text('No services'), findsNothing);
    expect(find.text('View'), findsNothing);
    expect(find.text('No open slots'), findsOneWidget);
    await tester.tap(find.text('Book Now'));
    expect(taps, 1);
    expect(tester.takeException(), isNull);
  });
}
