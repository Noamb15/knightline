import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
from review import accuracy, flip, grade, win


def label(before, after, top=False, mate=False, legal=30, prev=0, **kw):
    return grade(before, after, top, mate, legal, prev, **kw)[0]


class Grading(unittest.TestCase):
    def test_win_chance(self):
        self.assertAlmostEqual(win(("cp", 0)), 50)
        self.assertGreater(win(("mate", 1)), win(("mate", 5)))
        self.assertGreater(win(("mate", 20)), win(("cp", 9000)))
        self.assertLess(win(("mate", -1)), win(("mate", -5)))

    def test_on_time_mate_costs_nothing(self):
        self.assertEqual(flip(("mate", 0)), ("mate", 1))    # just delivered mate
        self.assertEqual(flip(("mate", -2)), ("mate", 3))   # opponent is mated in 2
        self.assertEqual(flip(("mate", 2)), ("mate", -2))

    def test_basic_labels(self):
        self.assertEqual(label(("cp", 20), ("cp", 20), top=True), "Best")
        self.assertEqual(label(("cp", 20), ("cp", 20), top=True, legal=1), "Forced")
        self.assertEqual(label(("cp", 20), ("cp", 20), top=True, prev=30), "Great")
        self.assertEqual(label(("cp", 20), ("cp", 10)), "Excellent")
        self.assertEqual(label(("cp", 20), ("cp", -900)), "Blunder")

    def test_miss_hands_back_the_gift(self):
        self.assertEqual(label(("cp", 500), ("cp", 0), prev=35), "Miss")

    def test_blunder_after_a_gift_is_still_a_blunder(self):
        self.assertEqual(label(("cp", 100), ("cp", -900), prev=15), "Blunder")

    def test_missed_mates(self):
        self.assertEqual(label(("mate", 1), ("cp", 900)), "Miss")
        self.assertEqual(label(("mate", 3), ("cp", 900)), "Miss")
        self.assertEqual(label(("mate", 2), ("mate", 3)), "Excellent")

    def test_lost_position_can_still_get_a_mistake(self):
        self.assertEqual(label(("cp", -900), ("mate", -1)), "Mistake")

    def test_brilliant_needs_a_real_sacrifice(self):
        self.assertEqual(label(("cp", 300), ("cp", 300), top=True, hang=(5, True)), "Brilliant")
        self.assertEqual(label(("cp", 300), ("cp", 300), top=True, hang=(5, True), captured=5), "Best")

    def test_accuracy(self):
        self.assertEqual(accuracy([0, 0]), 100)
        self.assertLess(accuracy([30]), accuracy([5]))


if __name__ == "__main__":
    unittest.main()
