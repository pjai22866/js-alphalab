import { Condition, RuleGroup } from "@/lib/api";
import ConditionRow from "./ConditionRow";

type Item = Condition | { any: Condition[] };

const DEFAULT_CONDITION: Condition = {
  left: { ind: "ema", period: 20 },
  op: "crosses_above",
  right: { ind: "ema", period: 50 },
};

function isAnyGroup(item: Item): item is { any: Condition[] } {
  return "any" in item;
}

export default function RuleGroupEditor({
  value,
  onChange,
}: {
  value: RuleGroup;
  onChange: (next: RuleGroup) => void;
}) {
  function updateItem(index: number, item: Item) {
    const all = [...value.all];
    all[index] = item;
    onChange({ all });
  }

  function removeItem(index: number) {
    onChange({ all: value.all.filter((_, i) => i !== index) });
  }

  function addCondition() {
    onChange({ all: [...value.all, { ...DEFAULT_CONDITION }] });
  }

  function addOrGroup() {
    onChange({
      all: [...value.all, { any: [{ ...DEFAULT_CONDITION }, { ...DEFAULT_CONDITION }] }],
    });
  }

  return (
    <div className="flex flex-col gap-2">
      {value.all.map((item, index) => (
        <div key={index} className="flex flex-col gap-2">
          {index > 0 && <div className="text-xs font-medium text-accent">AND</div>}

          {isAnyGroup(item) ? (
            <div className="flex flex-col gap-2 rounded border border-dashed border-accent/50 p-2">
              {item.any.map((cond, subIndex) => (
                <div key={subIndex} className="flex flex-col gap-2">
                  {subIndex > 0 && <div className="text-xs font-medium text-accent">OR</div>}
                  <ConditionRow
                    value={cond}
                    onChange={(next) => {
                      const any = [...item.any];
                      any[subIndex] = next;
                      updateItem(index, { any });
                    }}
                    onRemove={() => {
                      const any = item.any.filter((_, i) => i !== subIndex);
                      if (any.length < 2) {
                        removeItem(index);
                      } else {
                        updateItem(index, { any });
                      }
                    }}
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() => updateItem(index, { any: [...item.any, { ...DEFAULT_CONDITION }] })}
                className="self-start text-xs text-accent hover:underline"
              >
                + add OR option
              </button>
            </div>
          ) : (
            <ConditionRow
              value={item}
              onChange={(next) => updateItem(index, next)}
              onRemove={() => removeItem(index)}
            />
          )}
        </div>
      ))}

      <div className="flex gap-3">
        <button type="button" onClick={addCondition} className="text-xs text-accent hover:underline">
          + Add AND condition
        </button>
        <button type="button" onClick={addOrGroup} className="text-xs text-accent hover:underline">
          + Add OR group
        </button>
      </div>
    </div>
  );
}
