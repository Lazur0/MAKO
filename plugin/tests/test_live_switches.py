"""Settings that a running game can follow without a restart."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "py_modules"))

from mako_plugin import profile_storage, wrapper_generation  # noqa: E402
from mako_plugin.config_schema import ConfigurationManager  # noqa: E402

CHAIN = "# mine\neffects = cas:custom # keep\ntoggleKey = Home\ncasSharpness = 0.40\n"


class LiveSwitchTests(unittest.TestCase):
    def test_suspended_shaders_run_no_effect_and_return_unchanged(self):
        suspended = profile_storage.suspend_vkbasalt_content(CHAIN)
        active = [line for line in suspended.splitlines()
                  if not line.startswith("#") and line.split("=")[0].strip() == "effects"]
        self.assertEqual(active, ["effects = none"])
        self.assertIn("casSharpness = 0.40", suspended)
        self.assertEqual(profile_storage.suspend_vkbasalt_content(suspended), suspended)
        self.assertEqual(profile_storage.resume_vkbasalt_content(suspended), CHAIN)
        self.assertEqual(profile_storage.resume_vkbasalt_content(CHAIN), CHAIN)

    def test_suspension_covers_empty_repeated_and_hand_edited_chains(self):
        for content in ("", "toggleKey = Home\n", "effects = cas\neffects = fxaa\n"):
            with self.subTest(content=content):
                suspended = profile_storage.suspend_vkbasalt_content(content)
                self.assertIn("\neffects = none\n", "\n" + suspended)
                self.assertEqual(profile_storage.resume_vkbasalt_content(suspended), content)
        edited = profile_storage.suspend_vkbasalt_content(CHAIN).replace(
            "\neffects = none", "\neffects = smaa")
        self.assertIn("effects = smaa", profile_storage.resume_vkbasalt_content(edited))
        self.assertNotIn("effects = cas", profile_storage.resume_vkbasalt_content(edited))

    def test_renderer_loads_with_every_feature_off_unless_opted_out(self):
        config = dict(ConfigurationManager.get_defaults())
        config.update(frame_generation_provisioned=False, scaling_enabled=False,
                      disable_hdr_exposure=True)
        lines = wrapper_generation.script_configuration_lines(config)
        self.assertIn('mako_renderer_required="${MAKO_LIVE_SWITCHES:-1}"', lines)
        config["scaling_enabled"] = True
        self.assertIn("mako_renderer_required=1",
                      wrapper_generation.script_configuration_lines(config))

    def test_zink_composition_leaves_the_lease_able_to_follow_the_profile(self):
        config = dict(ConfigurationManager.get_defaults())
        config.update(enable_zink=True, zink_gamescope_composition=False)
        self.assertIn("export MAKO_GAMESCOPE_COMPOSITE_FORCE=0",
                      wrapper_generation.script_configuration_lines(config))


if __name__ == "__main__":
    unittest.main()
