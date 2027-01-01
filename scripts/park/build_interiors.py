"""欢乐天地：可游玩设施内部场景包批量导出。

用法：
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
      --python-exit-code 1 --python scripts/park/build_interiors.py [-- carousel coaster ...]

不带参数时构建全部：
  carousel / coaster / river_rafting / dolphin_theater / sea_lion_theater / beluga_theater /
  whale_shark / bird_paradise / petting_zoo / polar_teacups / drop_tower / kids_driving_school /
  ocean_wonder / polar_world / gate / center_lake / underwater_restaurant / forest /
  splash_pad / cheer_playland / fossil_dig / family_service
输出目录：prototype/park-3d/assets/interiors/
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from park_lib import export_glb, reset_scene
import interior_scene_rides as rides
import interior_scene_shows as shows
import interior_scene_walk as walk
import interior_scene_teacups as teacups
import interior_scene_tower as tower
import interior_scene_drive as drive
import interior_scene_ocean as ocean
import interior_scene_polar as polar
import interior_scene_gate as gate
import interior_scene_lake as lake
import interior_scene_restaurant as restaurant
import interior_scene_forest as forest
import interior_scene_splash as splash
import interior_scene_playland as playland
import interior_scene_fossil as fossil
import interior_scene_service as service

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "prototype", "park-3d", "assets", "interiors")

BUILDERS = {
    "carousel": (rides.build_carousel, "carousel.glb"),
    "coaster": (rides.build_coaster, "coaster.glb"),
    "river_rafting": (rides.build_river_rafting, "river_rafting.glb"),
    "dolphin_theater": (shows.build_dolphin_theater, "dolphin_theater.glb"),
    "sea_lion_theater": (shows.build_sea_lion_theater, "sea_lion_theater.glb"),
    "beluga_theater": (shows.build_beluga_theater, "beluga_theater.glb"),
    "whale_shark": (walk.build_whale_shark, "whale_shark.glb"),
    "bird_paradise": (walk.build_bird_paradise, "bird_paradise.glb"),
    "petting_zoo": (walk.build_petting_zoo, "petting_zoo.glb"),
    "polar_teacups": (teacups.build_polar_teacups, "polar_teacups.glb"),
    "drop_tower": (tower.build_drop_tower, "drop_tower.glb"),
    "kids_driving_school": (drive.build_kids_driving_school, "kids_driving_school.glb"),
    "ocean_wonder": (ocean.build_ocean_wonder, "ocean_wonder.glb"),
    "polar_world": (polar.build_polar_world, "polar_world.glb"),
    "gate": (gate.build_gate, "gate.glb"),
    "center_lake": (lake.build_center_lake, "center_lake.glb"),
    "underwater_restaurant": (restaurant.build_underwater_restaurant, "underwater_restaurant.glb"),
    "forest": (forest.build_forest, "forest.glb"),
    "splash_pad": (splash.build_splash_pad, "splash_pad.glb"),
    "cheer_playland": (playland.build_cheer_playland, "cheer_playland.glb"),
    "fossil_dig": (fossil.build_fossil_dig, "fossil_dig.glb"),
    "family_service": (service.build_family_service, "family_service.glb"),
}


def main():
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    names = args or list(BUILDERS)
    for name in names:
        fn, fname = BUILDERS[name]
        reset_scene()
        fn()
        import pavilion
        if name in ("dolphin_theater", "sea_lion_theater", "center_lake"):
            pavilion.theater(name)
        if name=="kids_driving_school":
            pavilion.village()
        export_glb(os.path.join(OUT, fname), draco=True)


if __name__ == "__main__":
    main()