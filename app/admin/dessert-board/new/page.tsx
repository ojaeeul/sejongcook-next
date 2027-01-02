'use client';

import DataEditor from '../../components/DataEditor';

export default function NewDessertPost() {
    return (
        <DataEditor
            title="디저트 게시물 작성"
            type="dessert"
            backLink="/course/dessert"
        />
    );
}
