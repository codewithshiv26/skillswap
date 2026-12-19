import { useEffect, useState } from 'react';
import { listSkills } from '../../api/skills';
import { useDebounce } from '../../hooks/useDebounce';

export default function SkillAutocomplete({ id, value, onChange, placeholder, disabled = false }) {
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const debouncedValue = useDebounce(value.trim(), 300);

  useEffect(() => {
    if (!debouncedValue) {
      return undefined;
    }

    let active = true;
    listSkills({ q: debouncedValue, limit: 8 })
      .then((skills) => {
        if (active) {
          setSuggestions(skills);
          setActiveIndex(-1);
        }
      })
      .catch(() => {
        if (active) {
          setSuggestions([]);
        }
      });

    return () => {
      active = false;
    };
  }, [debouncedValue]);

  const listId = `${id}-suggestions`;

  const choose = (skill) => {
    onChange(skill.name);
    setOpen(false);
    setSuggestions([]);
    setActiveIndex(-1);
  };

  const handleKeyDown = (event) => {
    if (!open || suggestions.length === 0) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) => (current <= 0 ? suggestions.length - 1 : current - 1));
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault();
      choose(suggestions[activeIndex]);
    } else if (event.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  const showList = open && suggestions.length > 0;

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        value={value}
        onChange={(event) => {
          const nextValue = event.target.value;
          onChange(nextValue);
          setOpen(true);
          setActiveIndex(-1);
          if (!nextValue.trim()) {
            setSuggestions([]);
          }
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          window.setTimeout(() => setOpen(false), 120);
        }}
        onKeyDown={handleKeyDown}
        className="ss-input"
        placeholder={placeholder}
        disabled={disabled}
        autoComplete="off"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          activeIndex >= 0 && showList ? `${id}-option-${activeIndex}` : undefined
        }
      />

      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1.5 max-h-60 w-full overflow-auto overscroll-contain rounded-ticket border border-line bg-surface p-1 shadow-ss"
        >
          {suggestions.map((skill, index) => (
            <li
              key={skill.id}
              id={`${id}-option-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm ${
                index === activeIndex ? 'bg-highlighter text-ink' : 'text-ink'
              }`}
              onMouseDown={(event) => {
                event.preventDefault();
                choose(skill);
              }}
            >
              <span className="truncate font-medium">{skill.name}</span>
              <span className="shrink-0 text-[11px] text-muted">
                {skill.unreviewed ? 'Unreviewed' : skill.category}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
