import { useEffect, useRef, useState } from 'react';

import axios from '@/lib/axios';

import BaseDialog from '@/components/base/BaseDialog';
import { Input } from '@/components/ui/input';

import { API_URL } from '@/constants/api-config';
import { isApiError } from '@/utils/error';
import { resolvePostCoverUrl } from '@/utils/post-ownership';

import { IUploadImageType } from '@/types/common/components';

export default function UploadImage({
  isAvatar,
  classCustom = '',
  value,
  onChange,
}: IUploadImageType) {
  const [avatar, setAvatar] = useState(value ?? '');
  const [image, setImage] = useState(value ?? '');
  const [dialogList, setDialogList] = useState({
    visible: false,
    message: '',
    title: '',
    submitBtn: 'Submit',
  });

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (value !== undefined) {
      setAvatar(value);
      setImage(value);
    }
  }, [value]);

  const handleUploadImage = (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const files = input.files;

    if (!files || files.length === 0) return;
    const reader = new FileReader();
    reader.onload = () => {
      void getUploadImage(files);
    };
    reader.readAsDataURL(files[0]);
  };

  const getUploadImage = async (files: FileList) => {
    if (files.length === 0) return;
    const file: File = files[0];
    if (file) {
      try {
        const dataBody = new FormData();
        dataBody.append('file', file);
        dataBody.append('FileName', file.name);
        const response = await axios.post(API_URL.UPLOAD_IMAGE, dataBody, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });
        const uploadedPath = response?.data?.filePath || '';
        setAvatar(uploadedPath);
        setImage(uploadedPath);
        if (onChange) {
          onChange(uploadedPath);
        }
      } catch (error: unknown) {
        let message = '';
        if (isApiError(error)) {
          message = error.message;
        }
        setDialogList((prev) => ({
          ...prev,
          visible: true,
          message,
          title: 'Error',
          submitBtn: 'Submit',
        }));
      }
    }
  };

  const handleSubmit = () => {
    setDialogList((prev) => ({
      ...prev,
      visible: false,
    }));
  };

  const handleClick = () => {
    inputRef.current?.click();
  };

  const rawAvatarSrc = value !== undefined ? value : avatar;
  const rawImageSrc = value !== undefined ? value : image;
  const avatarSrc = resolvePostCoverUrl(rawAvatarSrc);
  const imageSrc = resolvePostCoverUrl(rawImageSrc);

  return (
    <div
      className={`relative max-w-full overflow-hidden shadow-[1px_1px_15px_-5px_black] transition-transform duration-300 [transition-timing-function:ease] hover:scale-105 hover:cursor-pointer ${classCustom}`}
    >
      {isAvatar && (
        <img
          onClick={handleClick}
          className="h-full w-full object-cover transition-transform duration-300 [transition-timing-function:ease] after:absolute after:left-1/2 after:top-1/2 after:flex after:h-full after:w-full after:-translate-x-1/2 after:-translate-y-1/2 after:items-center after:justify-center after:bg-[var(--color-13)] after:content-[url('/images/icon/user.svg')]"
          alt="Avatar upload preview"
          src={avatarSrc}
        />
      )}
      {!isAvatar && (
        <img
          onClick={handleClick}
          className="relative h-full w-full rounded-[4px] object-cover transition-transform duration-300 [transition-timing-function:ease] after:absolute after:left-1/2 after:top-1/2 after:flex after:h-full after:w-full after:-translate-x-1/2 after:-translate-y-1/2 after:items-center after:justify-center after:bg-[#ecf0f1] after:content-[url('/images/icon/add-pic.svg')]"
          alt="Image upload preview"
          src={imageSrc}
        />
      )}
      <Input
        ref={inputRef}
        className="file-upload"
        id="picture"
        type="file"
        aria-label={isAvatar ? 'Upload avatar image' : 'Upload image'}
        onChange={handleUploadImage}
        accept="image/*"
      />
      <BaseDialog dialogList={dialogList} onSubmit={handleSubmit} />
    </div>
  );
}
