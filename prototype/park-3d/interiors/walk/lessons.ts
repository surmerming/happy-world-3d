export type Lesson = [zone: string, question: string, answers: [string, string], correct: number, why: string];
export const lessons: Record<string, Lesson> = {
  "restaurant/fish": [
    "穹顶观鱼",
    "留意这群小鱼，转弯时它们怎么游？",
    ["四散分开", "一起转向"],
    1,
    "鱼群朝相近的方向游，转弯后仍能跟上伙伴。",
  ],
  "ocean/jelly": [
    "水母",
    "看触手上方，伞盖怎样变化？",
    ["一收一张", "像石头一样不动"],
    0,
    "伞盖收缩时把水挤出去，推动水母前进。",
  ],
  "forest/butterfly": [
    "林间蝴蝶",
    "看身体两边，翅膀怎样动？",
    ["一边停着", "两边一起扇"],
    1,
    "两边的翅膀一起抬起、压下，帮助蝴蝶飞起来。",
  ],
  "farm/rabbit": ["兔子", "小兔停下来时，头顶上最显眼的是什么？", ["一对长耳朵", "两只角"], 0, "长耳朵帮助兔子听到周围的动静。"],
  "farm/goat": ["山羊", "看看山羊的头顶，长着什么？", ["羽毛", "一对角"], 1, "这只山羊的角长在头顶，耳朵在角的两侧。"],
  "aviary/toucan": ["巨嘴鸟", "看它的侧脸，哪里特别长？", ["喙", "耳朵"], 0, "大喙能帮它够到枝头的果子。"],
  "aviary/lorikeet": ["彩虹吸蜜鹦鹉", "留意它的喙，尖端朝哪里弯？", ["向上", "向下"], 1, "弯钩状的上喙可以帮鹦鹉抓住枝条。"],
  "aviary/conure": [
    "太阳锥尾鹦鹉",
    "看它伸展双翅，哪种动作会交替出现？",
    ["振翅和滑翔", "一直收着翅膀"],
    0,
    "振翅提供动力，伸开翅膀不拍动时就能滑翔一段。",
  ],
  "aviary/hornbill": [
    "双角犀鸟",
    "看大嘴的上方，那里有什么？",
    ["高高的盔突", "一对长耳朵"],
    0,
    "喙上方像头盔一样隆起的部分叫盔突。",
  ],
  "aviary/swan": ["黑天鹅", "弯弯的脖子尽头，喙是什么颜色？", ["绿色", "红色"], 1, "鲜红的喙和黑色羽毛形成鲜明对比。"],
  "aviary/pelican": ["白鹈鹕", "它的喙更像哪一样？", ["长长的夹子", "短短的钩子"], 0, "长喙下面还有能兜住鱼的喉囊。"],
  "aquarium/whale_shark": [
    "鲸鲨 · 鱼类",
    "跟着尾尖看，鲸鲨怎么推动身体？",
    ["左右摆尾", "上下拍尾"],
    0,
    "鲸鲨的尾鳍竖着，左右摆动。白鲸的尾鳍平展，上下拍动。名字里有鲸，鲸鲨却是鱼！",
  ],
  "polar/penguin": [
    "南极 · 帝企鹅",
    "看看身体两边，它的翅膀像什么？",
    ["扁扁的桨", "圆圆的球"],
    0,
    "帝企鹅用鳍状的翅膀划水，脚和尾巴帮它转向。",
  ],
  "polar/bear": [
    "北极 · 北极熊",
    "看它踩在雪上的前脚，脚掌是什么样的？",
    ["细细的蹄子", "宽宽的大掌"],
    1,
    "宽大的脚掌能分散重量，走在雪上就没那么容易陷下去。",
  ],
  "polar/seal": [
    "北太平洋 · 斑海豹",
    "顺着背看到尾部，毛皮上有什么？",
    ["深色斑点", "长长的条纹"],
    0,
    "浅色毛皮上散着深色斑点，这就是斑海豹名字的由来。",
  ],
  "polar/beluga": [
    "北极及亚北极 · 白鲸",
    "盯住尾巴尖，它往哪个方向摆？",
    ["左右摆", "上下摆"],
    1,
    "白鲸是哺乳动物，水平展开的尾鳍上下拍水。去鲸鲨馆再比一比！",
  ],
};
export function showLesson(box: HTMLElement, key: string, onAnswer: (correct: boolean) => void, replay: () => void) {
  const lesson = lessons[key];
  box.replaceChildren();
  if (!lesson) return;
  const [zone, q, options, right, why] = lesson;
  const desc = box.parentElement!.querySelector<HTMLElement>("[data-card-desc]")!;
  const title = box.parentElement!.querySelector("h3")!;
  title.textContent = zone;
  function button(text: string, click: () => void) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.onclick = click;
    box.append(b);
  }
  function ask() {
    desc.textContent = q;
    box.replaceChildren();
    options.forEach((answer, index) =>
      button(answer, () => {
        onAnswer(index === right);
        desc.textContent = (index === right ? "答对了！" : "再仔细看，") + why;
        box.replaceChildren();
        button("再看一次", () => {
          replay();
          ask();
        });
        button("继续参观", () => box.parentElement!.querySelector<HTMLButtonElement>(".walk-card-close")!.click());
      }),
    );
  }
  ask();
}
