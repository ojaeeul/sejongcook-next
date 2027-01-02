'use client';

import DataEditor from '../../components/DataEditor';

export default function NewCakePost() {
    return (
        <DataEditor
            title="케이크 게시물 작성"
            type="cake"
            backLink="/course/cake/board"
        />
    );
}
