import type React from 'react';
import { useCallback, useEffect, useState } from 'react';

import { useImeCompositionGuard } from '@/hooks/useImeCompositionGuard';

import { getCategoriesRequest } from '@/requests/common/categories';

import { normalizeCategories } from './helpers';
import { type SharedPostMeta, MAX_POST_CATEGORIES } from './types';

export function usePostCategoryPicker(
  sharedMeta: SharedPostMeta,
  setSharedMeta: React.Dispatch<React.SetStateAction<SharedPostMeta>>,
) {
  const [category, setCategory] = useState<string>('');
  const [categoryMenu, setCategoryMenu] = useState<string[]>([]);
  const [categoryDisable, setCategoryDisable] = useState(false);
  const { onCompositionStart, onCompositionEnd, isImeEnterGuarded } =
    useImeCompositionGuard({ trackDocumentComposition: true });

  useEffect(() => {
    setCategoryDisable(sharedMeta.categoryList.length >= MAX_POST_CATEGORIES);
  }, [sharedMeta.categoryList]);

  useEffect(() => {
    const trimmed = category.trim();
    if (!trimmed) {
      setCategoryMenu([]);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      getCategoriesRequest(trimmed)
        .then((response) => {
          if (cancelled) return;
          const list = Array.isArray(response) ? response : [];
          if (sharedMeta.categoryList.length > 0) {
            const existing = new Set(
              sharedMeta.categoryList.map((c) => c.toLowerCase()),
            );
            setCategoryMenu(
              list.filter(
                (item: string) =>
                  typeof item === 'string' && !existing.has(item.toLowerCase()),
              ),
            );
          } else {
            setCategoryMenu(list);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setCategoryMenu([]);
          }
        });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [category, sharedMeta.categoryList]);

  const handleCategory = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCategory(e.target.value);
  };

  const handleAddItemCategoryMenu = (item: string) => {
    if (categoryDisable) return;
    setSharedMeta((prev) => ({
      ...prev,
      categoryList: normalizeCategories([...prev.categoryList, item]),
    }));
    setCategory('');
  };

  const handleAddCurrentCategory = () => {
    const trimmed = category.trim();
    if (!trimmed || categoryDisable) return;
    const exists = sharedMeta.categoryList.some(
      (existing) => existing.toLowerCase() === trimmed.toLowerCase(),
    );
    if (exists) {
      setCategory('');
      return;
    }
    setSharedMeta((prev) => ({
      ...prev,
      categoryList: normalizeCategories([...prev.categoryList, trimmed]),
    }));
    setCategory('');
  };

  const handleCategoryKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (isImeEnterGuarded(event)) {
      return;
    }
    if (event.key === 'Enter' && category.trim()) {
      event.preventDefault();
      handleAddCurrentCategory();
    }
  };

  const deleteCategory = (index: number) => {
    const updatedCategoryList = [...sharedMeta.categoryList];
    updatedCategoryList.splice(index, 1);
    setSharedMeta((prev) => ({ ...prev, categoryList: updatedCategoryList }));
  };

  const resetCategoryInput = useCallback(() => {
    setCategory('');
  }, []);

  return {
    category,
    categoryMenu,
    categoryDisable,
    handleCategory,
    handleAddItemCategoryMenu,
    handleAddCurrentCategory,
    handleCategoryKeyDown,
    onCategoryCompositionStart: onCompositionStart,
    onCategoryCompositionEnd: onCompositionEnd,
    deleteCategory,
    resetCategoryInput,
  };
}
