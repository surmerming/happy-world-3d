"""欢乐天地：生成全园外观场景 park_exterior.glb。

用法：
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
      --python-exit-code 1 --python scripts/park/build_park_exterior.py

输出：prototype/park-3d/assets/park_exterior.glb（Draco 压缩）
导出对象约定（Three.js 端按前缀识别）：
  POI__{id}          可点击设施外观壳体
  anchor_{id}        标签锚点 Empty
  TRACK__train_loop  小火车轨道（extras.track_points 为 Three.js 坐标点列）
  STATION__{id}      站点中心线锚点 Empty（7 站）
  LAKE__center       中心湖水面网格（extras.lake 记录椭圆范围）
  SCATTER__trees / SCATTER__props  实例化散布数据（extras.items）
  ENV__*             地形、远山、道路、站台
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from park_lib import add_empty, export_glb, reset_scene
import park_buildings
import park_landmarks
import park_ocean_zone
import park_play_area
import park_polar
import park_rides
import park_site

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "prototype", "park-3d", "assets", "park_exterior.glb")

ANCHORS = {
    "gate": (0.0, -128.0, 34.0),
    "center_lake": (0.0, 12.0, 20.0),
    "cinema_5d": (56.0, -58.0, 23.0),
    "splash_pad": (100.0, -62.0, 9.0),
    "kids_driving_school": (134.0, -52.0, 9.0),
    "fossil_dig": (126.0, -88.0, 10.0),
    "carousel": (52.0, -24.0, 19.0),
    "polar_teacups": (78.0, -16.0, 11.0),
    "cheer_playland": (108.0, -22.0, 14.0),
    "family_service": (138.0, -18.0, 16.0),
    "petting_zoo": (108.0, 20.0, 20.0),
    "sea_lion_theater": (52.0, 42.0, 17.0),
    "jungle_coaster": (120.0, 66.0, 36.0),
    "drop_tower": (158.0, 82.0, 60.0),
    "forest": (54.0, 92.0, 20.0),
    "polar_world": (-34.0, 84.0, 50.0),
    "ocean_wonder": (20.0, 90.0, 15.0),
    "beluga_theater": (-90.0, 86.0, 17.0),
    "dolphin_theater": (-134.0, 74.0, 20.0),
    "aquarium": (-148.0, 42.0, 17.0),
    "wetlands": (-174.0, -6.0, 10.0),
    "underwater_restaurant": (-64.0, -10.0, 21.0),
    "river_rafting": (-108.0, 2.0, 22.0),
}


def main():
    reset_scene()
    park_site.build_terrain()
    park_site.build_lake()
    park_site.build_mountains()
    _, samples = park_site.build_track()
    park_site.build_stations(samples)
    _, road_lines = park_site.build_roads()
    park_site.build_scatter(samples, road_lines)

    park_buildings.build_gate()
    park_buildings.build_center_lake()
    park_buildings.build_petting_zoo()
    park_polar.build_whale_pavilion()
    park_landmarks.build_cinema_5d()
    park_landmarks.build_underwater_restaurant()
    park_rides.build_roller_coaster()
    park_rides.build_drop_tower()
    park_rides.build_carousel()
    park_rides.build_rainforest_rafting()
    park_play_area.build_splash_pad()
    park_play_area.build_kids_driving_school()
    park_play_area.build_fossil_dig()
    park_play_area.build_polar_teacups()
    park_play_area.build_cheer_playland()
    park_play_area.build_family_service()
    park_ocean_zone.build_sea_lion_theater()
    park_ocean_zone.build_forest()
    park_ocean_zone.build_ocean_wonder()
    park_ocean_zone.build_beluga_theater()
    park_ocean_zone.build_dolphin_theater()
    park_ocean_zone.build_aquarium()
    park_ocean_zone.build_wetlands()

    for fid, pos in ANCHORS.items():
        add_empty(f"anchor_{fid}", pos, {"facility_id": fid})

    export_glb(OUT, draco=True)


if __name__ == "__main__":
    main()