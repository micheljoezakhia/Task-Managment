import React, { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, Globe, Check } from "lucide-react";

const SUPPORTED_LANGUAGES = [
  {
    code: "en",
    name: "English",
    nativeName: "English",
    flag: "🇺🇸",
  },
  {
    code: "ar",
    name: "Arabic",
    nativeName: "العربية",
    flag: "🇱🇧",
  },
];

export default function LanguageSwitcher({
  variant = "default",
  size = "md",
  showFlag = true,
  showNativeName = true,
  className = "",
}) {
  const { i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const dropdownRef = useRef(null);
  const buttonRef = useRef(null);

  const currentLanguage =
    SUPPORTED_LANGUAGES.find((lang) => lang.code === i18n.language) ||
    SUPPORTED_LANGUAGES[0];

  const sizeClasses = {
    sm: "px-2 py-1 text-xs",
    md: "px-3 py-2 text-sm",
    lg: "px-4 py-3 text-base",
  };

  const iconSizes = {
    sm: "w-3 h-3",
    md: "w-4 h-4",
    lg: "w-5 h-5",
  };

  const variantClasses = {
    default:
      "bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 focus:ring-blue-500 focus:border-blue-500",
    outline:
      "bg-transparent border border-gray-300 text-gray-700 hover:bg-gray-50 focus:ring-blue-500 focus:border-blue-500",
    ghost:
      "bg-transparent border-transparent text-gray-700 hover:bg-gray-100 focus:ring-blue-500",
    primary:
      "bg-blue-600 border border-blue-600 text-white hover:bg-blue-700 focus:ring-blue-500",
  };

  // close dropdown when clicking outside or pressing Escape
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target) &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target)
      ) {
        handleClose();
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") handleClose();
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleEscape);
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
        document.removeEventListener("keydown", handleEscape);
      };
    }
  }, [isOpen]);

  const handleToggle = () => {
    if (isOpen) handleClose();
    else {
      setIsOpen(true);
      setIsAnimating(true);
    }
  };

  const handleClose = () => {
    setIsAnimating(false);
    setTimeout(() => setIsOpen(false), 150);
  };

  const handleLanguageChange = async (languageCode) => {
    if (languageCode === i18n.language) {
      handleClose();
      return;
    }

    try {
      await i18n.changeLanguage(languageCode); // change language
      localStorage.setItem("i18nextLng", languageCode); // persist selection
      handleClose();
    } catch (error) {
      console.error("Failed to change language:", error);
    }
  };

  const handleKeyDown = (event, languageCode) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleLanguageChange(languageCode);
    }
  };

  return (
    <div className={`relative inline-block text-left ${className}`}>
      {/* Trigger Button */}
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            handleToggle();
          }
        }}
        className={`
          inline-flex items-center justify-center gap-2 rounded-lg font-medium
          transition-all duration-200 ease-in-out
          focus:outline-none focus:ring-2 focus:ring-offset-2
          disabled:opacity-50 disabled:cursor-not-allowed
          ${sizeClasses[size]}
          ${variantClasses[variant]}
          ${isOpen ? "ring-2 ring-blue-500 ring-offset-2" : ""}
        `}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label="Select language"
      >
        <Globe className={`${iconSizes[size]} flex-shrink-0`} />

        <span className="flex items-center gap-2">
          {showFlag && (
            <span className="text-base leading-none" role="img" aria-hidden="true">
              {currentLanguage.flag}
            </span>
          )}
          <span className="font-medium">
            {showNativeName ? currentLanguage.nativeName : currentLanguage.name}
          </span>
        </span>

        <ChevronDown
          className={`${iconSizes[size]} flex-shrink-0 transition-transform duration-200 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          ref={dropdownRef}
          className={`
            absolute left-0 mt-2 min-w-48 origin-top-left
            bg-white rounded-lg shadow-lg ring-1 ring-black ring-opacity-5
            focus:outline-none z-50
            transform transition-all duration-150 ease-out
            ${isAnimating ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 -translate-y-2"}
          `}
          role="listbox"
          aria-orientation="vertical"
          aria-labelledby="language-switcher-button"
        >
          <div className="py-1">
            {SUPPORTED_LANGUAGES.map((language, index) => {
              const isSelected = language.code === i18n.language;
              const isFirst = index === 0;
              const isLast = index === SUPPORTED_LANGUAGES.length - 1;

              return (
                <button
                  key={language.code}
                  onClick={() => handleLanguageChange(language.code)}
                  onKeyDown={(e) => handleKeyDown(e, language.code)}
                  className={`
                    w-full flex items-center gap-3 px-4 py-3 text-left
                    transition-all duration-150 ease-in-out
                    hover:bg-gray-50 focus:bg-gray-50 focus:outline-none
                    ${isSelected ? "bg-blue-50 text-blue-700" : "text-gray-700"}
                    ${isFirst ? "rounded-t-lg" : ""}
                    ${isLast ? "rounded-b-lg" : ""}
                  `}
                  role="option"
                  aria-selected={isSelected}
                  tabIndex={0}
                >
                  <span className="text-lg leading-none flex-shrink-0" role="img" aria-hidden="true">
                    {language.flag}
                  </span>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-col">
                      <span className="font-medium text-sm truncate">{language.name}</span>
                      <span className="text-xs text-gray-500 truncate">{language.nativeName}</span>
                    </div>
                  </div>

                  {isSelected && <Check className="w-4 h-4 text-blue-600 flex-shrink-0" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
