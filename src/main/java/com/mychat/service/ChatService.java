package com.mychat.service;

import org.springframework.stereotype.Service;

import com.mychat.domain.ChatMessage;
import com.mychat.domain.ChatUser;
import com.mychat.domain.MessageType;
import com.mychat.repository.ChatMessageRepository;
import com.mychat.repository.UserRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class ChatService {

    private final ChatMessageRepository messageRepository;
    private final UserRepository userRepository;

    public ChatMessage saveTextMessage(Long roomId, String username, String message) {
        ChatUser user = userRepository.findByUsername(username).orElseThrow();

        ChatMessage msg = new ChatMessage();
        msg.setRoomId(roomId);
        msg.setSender(user.getNickname());
        msg.setContent(message);
        msg.setType(MessageType.TEXT);

        return messageRepository.save(msg);
    }

    public ChatMessage saveFileMessage(
            Long roomId,
            String username,
            String originalFileName,
            String savedPath,
            String contentType,
            long fileSize
    ) {
        ChatUser user = userRepository.findByUsername(username).orElseThrow();

        ChatMessage msg = new ChatMessage();
        msg.setRoomId(roomId);
        msg.setSender(user.getNickname());
        msg.setContent(originalFileName);
        msg.setFileName(originalFileName);
        msg.setFilePath(savedPath);
        msg.setFileType(contentType);
        msg.setFileSize(fileSize);

        if (contentType != null && contentType.startsWith("image/")) {
            msg.setType(MessageType.IMAGE);
        } else {
            msg.setType(MessageType.FILE);
        }

        return messageRepository.save(msg);
    }
}