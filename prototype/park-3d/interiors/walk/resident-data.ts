import type { WalkConfig } from "../../core/types";
import type { Lesson } from "./lessons-zh";

interface Resident {
  theme: WalkConfig["theme"];
  id: string;
  position: [number, number, number];
  size: number;
  lesson: Lesson;
}

export function residentData(
  tr: (zh: string, en: string) => string,
): Resident[] {
  return [
    {
      theme: "savanna",
      id: "giraffe",
      position: [-4, 0, -15],
      size: 5.6,
      lesson: [
        tr("长颈鹿", "Giraffe"),
        tr("它靠什么够到高处的树叶？", "What helps it reach high leaves?"),
        [tr("长脖子", "A long neck"), tr("短尾巴", "A short tail")],
        0,
        tr(
          "长脖子让它能吃到树冠上的嫩叶。",
          "Its long neck lets it reach leaves high in the trees.",
        ),
      ],
    },
    {
      theme: "savanna",
      id: "zebra",
      position: [-13, 0, -9],
      size: 2.85,
      lesson: [
        tr("斑马", "Zebra"),
        tr("身上的条纹是什么颜色？", "What colors are the stripes?"),
        [tr("红黄相间", "Red and yellow"), tr("黑白相间", "Black and white")],
        1,
        tr(
          "仔细看，每匹斑马的黑白条纹都有些不同。",
          "Each zebra has its own pattern of black and white stripes.",
        ),
      ],
    },
    {
      theme: "savanna",
      id: "white-rhino",
      position: [-16, 0, 2],
      size: 3.7,
      lesson: [
        tr("白犀牛", "White rhino"),
        tr("角长在什么地方？", "Where are the horns?"),
        [tr("鼻子上方", "Above the nose"), tr("耳朵后面", "Behind the ears")],
        0,
        tr(
          "看鼻子上方，前面的角比后面的更长。",
          "Look above the nose. The front horn is longer.",
        ),
      ],
    },
    {
      theme: "savanna",
      id: "asian-elephant",
      position: [-5.8, 0, 2.7],
      size: 4.65,
      lesson: [
        tr("亚洲象", "Asian elephant"),
        tr("长鼻子能帮它做什么？", "What can the trunk do?"),
        [tr("抓取食物", "Pick up food"), tr("展开飞行", "Spread out to fly")],
        0,
        tr(
          "象鼻可以卷起草叶送到嘴边。",
          "The trunk can curl around grass and lift it to the mouth.",
        ),
      ],
    },
    {
      theme: "savanna",
      id: "hippopotamus",
      position: [1.8, -0.52, -1],
      size: 3.65,
      lesson: [
        tr("河马", "Hippo"),
        tr("泡在水里时，哪部分还露在外面？", "What stays above the water?"),
        [tr("脚趾", "Toes"), tr("眼睛和耳朵", "Eyes and ears")],
        1,
        tr(
          "眼睛和耳朵长得高，身体泡在水里也能观察周围。",
          "High eyes and ears help a hippo watch and listen while it soaks.",
        ),
      ],
    },
    {
      theme: "savanna",
      id: "african-lion",
      position: [-10, 0.52, 13],
      size: 2.7,
      lesson: [
        tr("非洲狮", "African lion"),
        tr("这头雄狮的鬃毛长在哪里？", "Where is the mane?"),
        [tr("脖子周围", "Around the neck"), tr("脚趾之间", "Between the toes")],
        0,
        tr(
          "浓密的鬃毛围住雄狮的脸和脖子。",
          "The mane frames the male lion’s face and neck.",
        ),
      ],
    },
    {
      theme: "savanna",
      id: "ostrich",
      position: [8, 0, -14],
      size: 2.55,
      lesson: [
        tr("鸵鸟", "Ostrich"),
        tr("它靠什么在草原上奔跑？", "What powers its running?"),
        [tr("一对翅膀", "Two wings"), tr("两条长腿", "Two long legs")],
        1,
        tr(
          "鸵鸟迈开长腿奔跑，翅膀帮助它保持平衡。",
          "Long legs power its stride and wings help it balance.",
        ),
      ],
    },
    {
      theme: "savanna",
      id: "oryx",
      position: [16, 0, -2],
      size: 2.7,
      lesson: [
        tr("剑羚", "Oryx"),
        tr("头顶的角像什么？", "What do its horns look like?"),
        [tr("两把长剑", "Long swords"), tr("两片圆叶", "Round leaves")],
        0,
        tr(
          "两支细长的角从头顶向后伸。",
          "Two slender horns extend back from the head.",
        ),
      ],
    },
    {
      theme: "savanna",
      id: "meerkat",
      position: [12, 0, 10],
      size: 0.78,
      lesson: [
        tr("狐獴", "Meerkat"),
        tr("它用什么姿势放哨？", "How does it keep watch?"),
        [tr("趴着睡觉", "Sleeping flat"), tr("挺身站立", "Standing upright")],
        1,
        tr(
          "站起身后，狐獴就能越过草丛观察远处。",
          "Standing tall helps it see over the grass.",
        ),
      ],
    },

    {
      theme: "forest",
      id: "giant-panda",
      position: [-6.1, 0.02, 10.7],
      size: 1.45,
      lesson: [
        tr("大熊猫", "Giant panda"),
        tr("眼睛周围是什么颜色？", "What color surrounds its eyes?"),
        [tr("黑色", "Black"), tr("白色", "White")],
        0,
        tr(
          "两块黑眼斑和白脸形成鲜明对比。",
          "Two dark patches stand out on its white face.",
        ),
      ],
    },
    {
      theme: "forest",
      id: "koala",
      position: [-5.7, 0.02, 1.1],
      size: 1.05,
      lesson: [
        tr("考拉", "Koala"),
        tr(
          "鼻子两边伸出了什么？",
          "What sticks out on either side of its head?",
        ),
        [
          tr("尖尖的角", "Pointed horns"),
          tr("毛茸茸的圆耳朵", "Fluffy round ears"),
        ],
        1,
        tr("两只圆耳朵边缘长着蓬松的毛。", "Soft fur fringes both round ears."),
      ],
    },
    {
      theme: "forest",
      id: "golden-snub-nosed-monkey",
      position: [4.85, 0.4, 10.3],
      size: 1.12,
      lesson: [
        tr("金丝猴", "Golden snub-nosed monkey"),
        tr("脸旁的长毛像什么颜色？", "What color is the fur beside its face?"),
        [tr("金黄色", "Golden yellow"), tr("深绿色", "Dark green")],
        0,
        tr(
          "脸两侧的金毛像一条围巾。",
          "Golden fur frames the face like a scarf.",
        ),
      ],
    },
    {
      theme: "polar",
      id: "arctic-fox",
      position: [-5.5, 0.01, 8.7],
      size: 1.1,
      lesson: [
        tr("北极狐", "Arctic fox"),
        tr("尾巴看起来像什么？", "What does the tail look like?"),
        [tr("细绳", "Thin string"), tr("蓬松的毛刷", "A fluffy brush")],
        1,
        tr(
          "长长的毛让尾巴显得又粗又蓬松。",
          "Long fur makes the tail look thick and fluffy.",
        ),
      ],
    },
    {
      theme: "polar",
      id: "walrus",
      position: [9.5, 0.01, 6.8],
      size: 2.6,
      lesson: [
        tr("海象", "Walrus"),
        tr("嘴边的长牙朝哪里伸？", "Which way do the tusks point?"),
        [tr("向下", "Down"), tr("向上", "Up")],
        0,
        tr(
          "两颗长牙从上颌向下伸出。",
          "Two long tusks hang down from the upper jaw.",
        ),
      ],
    },
    {
      theme: "farm",
      id: "capybara",
      position: [6, 0.01, 13.7],
      size: 1.25,
      lesson: [
        tr("水豚", "Capybara"),
        tr("耳朵长在头的哪里？", "Where are the ears?"),
        [tr("下巴旁边", "Beside the chin"), tr("头顶两侧", "High on the head")],
        1,
        tr(
          "小耳朵的位置很高，露出水面就能听动静。",
          "Its little ears sit high above its cheeks.",
        ),
      ],
    },
    {
      theme: "farm",
      id: "aldabra-giant-tortoise",
      position: [-5.1, 0.01, 13.3],
      size: 1.32,
      lesson: [
        tr("亚达伯拉象龟", "Aldabra giant tortoise"),
        tr("背甲的轮廓像什么？", "What shape is the shell?"),
        [tr("圆拱顶", "A dome"), tr("平盘子", "A flat plate")],
        0,
        tr("背甲高高隆起，像一座小山。", "Its shell rises like a little hill."),
      ],
    },
    {
      theme: "aviary",
      id: "black-necked-swan",
      position: [3.6, -0.16, 0.5],
      size: 1.55,
      lesson: [
        tr("黑颈天鹅", "Black-necked swan"),
        tr(
          "黑色的长颈连着什么颜色的身体？",
          "What color is the body below the black neck?",
        ),
        [tr("白色", "White"), tr("黑色", "Black")],
        0,
        tr(
          "黑颈和白色身体的交界很清楚。",
          "Look at the sharp boundary between black neck and white body.",
        ),
      ],
    },
    {
      theme: "aviary",
      id: "emu",
      position: [-6.5, 0.01, 5.6],
      size: 1.76,
      lesson: [
        tr("鸸鹋", "Emu"),
        tr("看看脚下，最显眼的是什么？", "What supports the shaggy body?"),
        [tr("一双脚蹼", "Webbed feet"), tr("两条长腿", "Two long legs")],
        1,
        tr(
          "两条长腿支撑着羽毛蓬松的身体。",
          "Two long legs reach down beneath the feathers.",
        ),
      ],
    },
    {
      theme: "aquarium",
      id: "scalloped-hammerhead",
      position: [7, 3.6, 6],
      size: 3.3,
      lesson: [
        tr("双髻鲨", "Scalloped hammerhead"),
        tr("头部向哪里展开？", "Which way does the head spread?"),
        [tr("左右两侧", "Side to side"), tr("上下两边", "Up and down")],
        0,
        tr(
          "头部向两侧伸展，轮廓像一把锤子。",
          "The head spreads sideways like a hammer.",
        ),
      ],
    },
    {
      theme: "ocean",
      id: "horned-sea-star",
      position: [-22.64, 2.53, 0.38],
      size: 0.52,
      lesson: [
        tr("海星", "Horned sea star"),
        tr("从中心向外数，有几条腕？", "Count the arms. How many are there?"),
        [tr("三条", "Three"), tr("五条", "Five")],
        1,
        tr(
          "这只海星的五条腕从中心向外伸开。",
          "Five arms radiate from the center of this sea star.",
        ),
      ],
    },
    {
      theme: "ocean",
      id: "sea-urchin",
      position: [-22.56, 2.53, -0.23],
      size: 0.4,
      lesson: [
        tr("海胆", "Sea urchin"),
        tr("圆圆的身体外面有什么？", "What covers the round body?"),
        [tr("密密的刺", "Spines"), tr("柔软的羽毛", "Soft feathers")],
        0,
        tr(
          "一根根刺从身体表面向四周伸出。",
          "Spines point out in every direction.",
        ),
      ],
    },
  ];
}
